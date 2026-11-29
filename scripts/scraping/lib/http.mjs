// Cliente HTTP "educado" para scraping:
// - se identifica con un User-Agent propio
// - respeta robots.txt (RFC 9309) antes de pedir cualquier página
// - hace una petición a la vez por sitio, con una pausa entre ellas
// - reintenta ante 429/5xx respetando Retry-After
// - guarda las respuestas en disco para no repetir peticiones
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Wikimedia pide un User-Agent que identifique al script. Puedes agregar un contacto
// (correo o URL) con la variable de entorno SCRAPER_USER_AGENT
const USER_AGENT =
  process.env.SCRAPER_USER_AGENT || 'liga-scraper/1.0 (script academico de scraping; Node.js)';
const PAUSA_MS = Number(process.env.SCRAPER_PAUSA_MS ?? 750);
const HORAS_CACHE = Number(process.env.SCRAPER_HORAS_CACHE ?? 24);
const CARPETA_CACHE = path.resolve(import.meta.dirname, '..', '.cache');
const REINTENTOS = 3;
const USAR_CACHE = !process.argv.includes('--refrescar');

const estadisticas = { peticiones: 0, desdeCache: 0, bloqueadasPorRobots: 0, noEncontradas: 0 };

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

// Una cola por sitio: las peticiones a un mismo host van de a una y con pausa
const colas = new Map();
const ultimaPeticion = new Map();

function enCola(host, tarea) {
  const anterior = colas.get(host) ?? Promise.resolve();
  const siguiente = anterior
    .catch(() => {})
    .then(async () => {
      const espera = (ultimaPeticion.get(host) ?? 0) + PAUSA_MS - Date.now();
      if (espera > 0) await esperar(espera);
      try {
        return await tarea();
      } finally {
        ultimaPeticion.set(host, Date.now());
      }
    });
  colas.set(host, siguiente);
  return siguiente;
}

async function pedirConReintentos(url, aceptar) {
  for (let intento = 0; ; intento += 1) {
    let respuesta;
    try {
      estadisticas.peticiones += 1;
      respuesta = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: aceptar },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      if (intento >= REINTENTOS) throw error;
      await esperar(2000 * 2 ** intento);
      continue;
    }

    if (respuesta.status === 429 || respuesta.status >= 500) {
      if (intento >= REINTENTOS) throw new Error(`HTTP ${respuesta.status} en ${url}`);
      const retryAfter = Number(respuesta.headers.get('retry-after'));
      await esperar(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 2000 * 2 ** intento);
      continue;
    }
    return respuesta;
  }
}

// ---------- robots.txt ----------

const robotsPorOrigen = new Map();

function patronARegex(patron) {
  const anclado = patron.endsWith('$');
  const cuerpo = (anclado ? patron.slice(0, -1) : patron)
    .split('*')
    .map((parte) => parte.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${cuerpo}${anclado ? '$' : ''}`);
}

function parsearRobots(texto) {
  const grupos = [];
  let grupo = null;
  let ultimaFueAgente = false;

  for (const lineaCruda of texto.split(/\r?\n/)) {
    const linea = lineaCruda.replace(/#.*/, '').trim();
    const separador = linea.indexOf(':');
    if (!linea || separador < 0) continue;
    const campo = linea.slice(0, separador).trim().toLowerCase();
    const valor = linea.slice(separador + 1).trim();

    if (campo === 'user-agent') {
      if (!ultimaFueAgente) {
        grupo = { agentes: [], reglas: [] };
        grupos.push(grupo);
      }
      grupo.agentes.push(valor.toLowerCase());
      ultimaFueAgente = true;
    } else {
      ultimaFueAgente = false;
      // Un Disallow vacío no prohíbe nada
      if (grupo && (campo === 'allow' || campo === 'disallow') && valor) {
        grupo.reglas.push({ permitir: campo === 'allow', patron: valor, regex: patronARegex(valor) });
      }
    }
  }

  const producto = USER_AGENT.split('/')[0].toLowerCase();
  const propios = grupos.filter((g) => g.agentes.some((a) => a !== '*' && a === producto));
  const elegidos = propios.length > 0 ? propios : grupos.filter((g) => g.agentes.includes('*'));
  return elegidos.flatMap((g) => g.reglas);
}

function rutaPermitida(reglas, ruta) {
  let mejor = null;
  for (const regla of reglas) {
    if (!regla.regex.test(ruta)) continue;
    const masLarga = !mejor || regla.patron.length > mejor.patron.length;
    const empateQuePermite = mejor && regla.patron.length === mejor.patron.length && regla.permitir;
    if (masLarga || empateQuePermite) mejor = regla;
  }
  return mejor ? mejor.permitir : true;
}

async function reglasRobots(origen) {
  if (!robotsPorOrigen.has(origen)) {
    const promesa = enCola(new URL(origen).host, async () => {
      const respuesta = await pedirConReintentos(`${origen}/robots.txt`, 'text/plain');
      // RFC 9309: 4xx = sin restricciones; 5xx o sin respuesta = todo prohibido
      if (respuesta.status >= 400 && respuesta.status < 500) return [];
      if (!respuesta.ok) return [{ permitir: false, patron: '/', regex: /^\// }];
      return parsearRobots(await respuesta.text());
    }).catch(() => [{ permitir: false, patron: '/', regex: /^\// }]);
    robotsPorOrigen.set(origen, promesa);
  }
  return robotsPorOrigen.get(origen);
}

async function permitidoPorRobots(url) {
  const { origin, pathname, search } = new URL(url);
  const reglas = await reglasRobots(origin);
  const ruta = pathname + search;
  let decodificada = ruta;
  try {
    decodificada = decodeURIComponent(ruta);
  } catch {
    // ruta con codificación inválida: se evalúa solo tal cual
  }
  return rutaPermitida(reglas, ruta) && rutaPermitida(reglas, decodificada);
}

// ---------- caché en disco ----------

function archivoCache(url) {
  const hash = createHash('sha1').update(url).digest('hex');
  return path.join(CARPETA_CACHE, new URL(url).host, `${hash}.json`);
}

async function leerCache(url) {
  if (!USAR_CACHE) return undefined;
  try {
    const guardado = JSON.parse(await readFile(archivoCache(url), 'utf8'));
    if (Date.now() - guardado.fecha > HORAS_CACHE * 3_600_000) return undefined;
    return guardado.contenido; // null = la página no existe
  } catch {
    return undefined;
  }
}

async function guardarCache(url, contenido) {
  const archivo = archivoCache(url);
  await mkdir(path.dirname(archivo), { recursive: true });
  await writeFile(archivo, JSON.stringify({ url, fecha: Date.now(), contenido }));
}

// ---------- API pública ----------

/**
 * Descarga una URL respetando robots.txt, la pausa por sitio y la caché.
 * Devuelve el texto (o JSON si tipo = 'json'), o null si la página no existe (404).
 * Lanza un error si robots.txt no permite la URL.
 */
export async function obtener(url, { tipo = 'texto' } = {}) {
  const enCache = await leerCache(url);
  if (enCache !== undefined) {
    estadisticas.desdeCache += 1;
    return enCache;
  }

  if (!(await permitidoPorRobots(url))) {
    estadisticas.bloqueadasPorRobots += 1;
    throw new Error(`robots.txt no permite ${url}`);
  }

  const aceptar = tipo === 'json' ? 'application/json' : 'text/html,application/xhtml+xml';
  const contenido = await enCola(new URL(url).host, async () => {
    const respuesta = await pedirConReintentos(url, aceptar);
    if (respuesta.status === 404) {
      estadisticas.noEncontradas += 1;
      return null;
    }
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status} en ${url}`);
    return tipo === 'json' ? respuesta.json() : respuesta.text();
  });

  await guardarCache(url, contenido);
  return contenido;
}

export function resumenHttp() {
  return { ...estadisticas };
}

// Ejecuta tareas en paralelo con un máximo de "limite" a la vez
export async function enParalelo(elementos, limite, tarea) {
  const resultados = new Array(elementos.length);
  let siguiente = 0;
  async function trabajador() {
    while (siguiente < elementos.length) {
      const indice = siguiente;
      siguiente += 1;
      resultados[indice] = await tarea(elementos[indice], indice);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, elementos.length) }, trabajador));
  return resultados;
}
