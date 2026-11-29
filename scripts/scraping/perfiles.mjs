// Perfiles individuales de jugadores con foto.
// 1. Reúne a los jugadores de los planteles de Wikipedia: Liga de Primera + las ligas de <salida>/ligas.json
// 2. Lee el artículo de cada jugador (ficha, trayectoria, resumen y foto)
// 3. Lee la página de la foto en Wikimedia Commons para guardar autor y licencia
// Resultado: <salida>/perfiles-jugadores.json (por defecto data/; el backend lo usa como seed)
//
// Uso: npm run scraping:perfiles -- [--temporada 2026] [--limite 50] [--salida carpeta] [--refrescar]
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { enParalelo, obtener, resumenHttp } from './lib/http.mjs';
import { decimal, entero, fechaIso, limpiar, normalizar, slug } from './lib/texto.mjs';
import {
  LICENCIA_WIKIPEDIA,
  cargarArticulo,
  clubesDeTablaInformacion,
  enlaceArticulo,
  plantillaDeClub,
  tablasConSeccion,
  textoCelda,
  tituloDesdeUrl,
} from './lib/wikipedia.mjs';

function argumento(nombre, porDefecto) {
  const indice = process.argv.indexOf(nombre);
  return indice >= 0 && process.argv[indice + 1] ? process.argv[indice + 1] : porDefecto;
}

const TEMPORADA = Number(argumento('--temporada', new Date().getFullYear()));
const LIMITE = Number(argumento('--limite', Infinity));
const CARPETA = path.resolve(argumento('--salida', path.join(import.meta.dirname, '../../data')));
const ENTRADA_LIGAS = path.join(CARPETA, 'ligas.json');
const SALIDA = path.join(CARPETA, 'perfiles-jugadores.json');

// Mismos ids que las competiciones de la app
const COMPETICIONES = {
  1: 'Liga de Primera',
  2: 'Liga de Ascenso',
  3: 'Liga Femenina',
  4: 'Liga de Segunda',
  7: 'Copa de la Liga',
};

const hoy = new Date();
function edadA(fecha) {
  const nacimiento = new Date(`${fecha}T00:00:00`);
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  if (hoy < new Date(hoy.getFullYear(), nacimiento.getMonth(), nacimiento.getDate())) edad -= 1;
  return edad;
}

// ---------- 1. jugadores de los planteles ----------

const candidatos = new Map();

// El mismo jugador puede venir de dos competiciones (ej. Liga de Primera y Copa de la Liga).
// clubCodigo distingue al plantel femenino del masculino de un mismo club
function agregarCandidato(jugador, competicionId) {
  const clave = jugador.wikipedia ?? `${normalizar(jugador.nombre)}|${jugador.clubCodigo}`;
  const existente = candidatos.get(clave);
  if (existente) {
    existente.competiciones.add(competicionId);
    for (const [campo, valor] of Object.entries(jugador)) {
      if (existente[campo] == null && valor != null) existente[campo] = valor;
    }
    return existente;
  }
  const nuevo = { ...jugador, competiciones: new Set([competicionId]), estadisticas: [] };
  candidatos.set(clave, nuevo);
  return nuevo;
}

async function jugadoresDePrimera() {
  const articulo = await cargarArticulo(`Primera División de Chile ${TEMPORADA}`);
  if (!articulo) {
    console.warn('  ✗ No se encontró el artículo de la Liga de Primera');
    return;
  }
  const clubes = clubesDeTablaInformacion(articulo.$, tablasConSeccion(articulo.$));
  for (const club of clubes) {
    if (!club.wikipedia) continue;
    const articuloClub = await cargarArticulo(club.wikipedia);
    const { jugadores, motivo } = articuloClub
      ? plantillaDeClub(articuloClub, TEMPORADA, 'masculino')
      : { jugadores: [], motivo: 'artículo no encontrado' };
    console.log(`  · ${club.nombre}: ${jugadores.length} jugadores${motivo ? ` (${motivo})` : ''}`);
    for (const jugador of jugadores) {
      // Mismo codigo que el club en ligas.json (sale del título del artículo)
      agregarCandidato({ ...jugador, club: club.nombre, clubId: slug(club.nombre), clubCodigo: slug(club.wikipedia) }, 1);
    }
  }
}

async function jugadoresDeLigas() {
  if (!existsSync(ENTRADA_LIGAS)) {
    console.warn(`  ! No existe ${ENTRADA_LIGAS}: corre antes "npm run scraping:ligas" para sumar las otras ligas`);
    return;
  }
  const { ligas } = JSON.parse(await readFile(ENTRADA_LIGAS, 'utf8'));
  for (const liga of ligas) {
    const codigoDeClub = new Map((liga.clubes ?? []).map((club) => [club.id, club.codigo]));
    for (const { id, ...datos } of liga.jugadores ?? []) {
      // El perfil usa el mismo id que el jugador en ligas.json, así los goleadores enlazan a su perfil
      const candidato = agregarCandidato({ ...datos, clubCodigo: codigoDeClub.get(datos.clubId) ?? null }, liga.id);
      candidato.idLiga ??= id;
    }
    // Goles de la tabla de goleadores de esa liga
    for (const goleador of liga.goleadores ?? []) {
      const candidato = [...candidatos.values()].find(
        (c) =>
          (goleador.wikipedia && c.wikipedia === goleador.wikipedia) ||
          (normalizar(c.nombre) === normalizar(goleador.jugador) && normalizar(c.club) === normalizar(goleador.club ?? '')),
      );
      candidato?.estadisticas.push({
        competicionId: liga.id,
        competicion: COMPETICIONES[liga.id] ?? liga.nombre,
        temporada: liga.temporada,
        goles: goleador.goles,
        partidos: goleador.partidos,
        posicionGoleadores: goleador.posicion,
      });
    }
    console.log(`  · ${liga.nombre}: ${liga.jugadores?.length ?? 0} jugadores`);
  }
}

// ---------- 2. artículo del jugador ----------

const POSICIONES = [
  [/guardamet|porter|arquer/, 'Arquero'],
  [/defens|lateral|central|zaguer|carriler|libero/, 'Defensa'],
  [/centrocamp|mediocamp|volante|medio|enganche|pivote|interior/, 'Mediocampista'],
  [/delanter|extremo|punta|ariete|atacante/, 'Delantero'],
];

function datosInfobox($, infobox) {
  const datos = new Map();
  infobox.find('tr').each((_, tr) => {
    const etiqueta = limpiar($(tr).children('th').first().text());
    const celda = $(tr).children('td').last();
    if (etiqueta && celda.length) datos.set(etiqueta, celda);
  });
  // Busca por varias etiquetas posibles: primero exacta, después con sufijo ("Dorsal" -> "Dorsal(es)")
  return (...etiquetas) => {
    for (const etiqueta of etiquetas) if (datos.has(etiqueta)) return datos.get(etiqueta);
    for (const etiqueta of etiquetas) {
      for (const [clave, celda] of datos) if (clave.startsWith(`${etiqueta}(`) || clave.startsWith(`${etiqueta} `)) return celda;
    }
    return null;
  };
}

// Lista "Club (2011-2016)", con "→" para los préstamos
function trayectoria($, infobox) {
  const titulo = infobox.find('th').filter((_, th) => limpiar($(th).text()) === 'Trayectoria').first();
  return titulo
    .closest('tr')
    .nextAll('tr')
    .first()
    .find('li')
    .toArray()
    .map((li) => {
      const texto = limpiar($(li).text());
      // (2017), (2019-2025), (2025-act.) o (2026-)
      const anios = texto.match(/\((\d{4})\s*(?:([-–])\s*(\d{4})?\s*(act\.?|actualidad|presente)?)?\s*\)/i);
      const hasta = anios?.[3] ? Number(anios[3]) : null;
      const sigueAhi = Boolean(anios?.[2] && !anios[3]);
      return {
        club: enlaceArticulo($, li)?.texto || texto.replace(/^→\s*/, '').replace(/\s*\(.*$/, ''),
        desde: anios ? Number(anios[1]) : null,
        hasta: anios && !anios[2] ? Number(anios[1]) : hasta,
        actual: sigueAhi,
        prestamo: texto.startsWith('→'),
      };
    })
    .filter((paso) => paso.club);
}

function primerParrafo($) {
  for (const p of $('#mw-content-text > .mw-parser-output p').toArray()) {
    const copia = $(p).clone();
    copia.find('sup, style, .reference, .noprint').remove();
    const texto = limpiar(copia.text());
    if (texto.length > 40) return texto.length > 700 ? `${texto.slice(0, 697)}...` : texto;
  }
  return null;
}

// Gentilicio -> país, para que coincida con las nacionalidades de los planteles ("Chilena" -> "Chile")
const PAIS_POR_GENTILICIO = {
  chilen: 'Chile', argentin: 'Argentina', urugua: 'Uruguay', paragua: 'Paraguay', colombian: 'Colombia',
  venezolan: 'Venezuela', peruan: 'Perú', bolivian: 'Bolivia', ecuatorian: 'Ecuador', brasilen: 'Brasil',
  estadounidense: 'Estados Unidos', espanol: 'España', italian: 'Italia', grieg: 'Grecia', frances: 'Francia',
  aleman: 'Alemania', mexican: 'México', panamen: 'Panamá', costarricense: 'Costa Rica', haitian: 'Haití',
  japones: 'Japón', portugues: 'Portugal', cuban: 'Cuba', dominican: 'República Dominicana', canadiense: 'Canadá',
  palestin: 'Palestina', croata: 'Croacia', serbi: 'Serbia', ingles: 'Inglaterra', britanic: 'Reino Unido',
  siri: 'Siria',
};

// "Chilena", "Chilenos" o "Estado de Palestina" -> nombre del país ("Chile", "Palestina")
function paisDeGentilicio(texto) {
  const limpio = normalizar(texto).replace(/^estado de /, '');
  const entrada = Object.entries(PAIS_POR_GENTILICIO).find(([raiz]) => limpio.startsWith(raiz));
  return entrada ? entrada[1] : limpiar(texto).replace(/^Estado de /, '');
}

// La celda "Nacionalidad(es)" enlaza al país ("Chilena" -> artículo "Chile"); si no hay enlace, se usa el gentilicio
function paisesDeNacionalidad($, celda) {
  if (!celda) return [];
  const enlazados = $(celda)
    .find('a[href*="/wiki/"]')
    .toArray()
    .map((a) => tituloDesdeUrl($(a).attr('href')))
    .filter((titulo) => titulo && !/[:(]|nacionalidad|ciudadan/i.test(titulo));
  if (enlazados.length > 0) return [...new Set(enlazados.map(paisDeGentilicio))];
  const partes = ($(celda).html() ?? '')
    .split(/<br\s*\/?>/i)
    .flatMap((html) => limpiar(cheerio.load(html).text()).split(/,|\sy\s|\s+(?=[A-ZÁÉÍÓÚ])/))
    .map(limpiar)
    .filter(Boolean);
  return [...new Set(partes.map(paisDeGentilicio))];
}

const IMAGEN_NO_FOTO = /flag|bandera|kit[_ ]|escudo|logo|crest|\.svg$/i;

// Página del archivo en Commons (o en Wikipedia si es un archivo local): URL original, autor y licencia
async function datosDeFoto(archivo) {
  const nombre = archivo.replace(/^(Archivo|File|Imagen):/i, '');
  const ruta = encodeURIComponent(`File:${nombre}`.replaceAll(' ', '_')).replace(/%3A/g, ':');
  for (const sitio of ['https://commons.wikimedia.org', 'https://es.wikipedia.org']) {
    const pagina = `${sitio}/wiki/${ruta}`;
    const html = await obtener(pagina);
    if (!html) continue;
    const $ = cheerio.load(html);
    const original = ($('.fullMedia a').attr('href') || $('meta[property="og:image"]').attr('content') || '').replace(/\?.*$/, '');
    const autor = limpiar($('#fileinfotpl_aut').next('td').text()) || limpiar($('.licensetpl_attr').first().text()) || null;
    return {
      original: original ? original.replace(/^\/\//, 'https://') : null,
      autor: autor && autor.length > 200 ? `${autor.slice(0, 197)}...` : autor,
      licencia: limpiar($('.licensetpl_short').first().text()) || null,
      urlLicencia: limpiar($('.licensetpl_link').first().text()) || null,
      pagina,
    };
  }
  return { original: null, autor: null, licencia: null, urlLicencia: null, pagina: null };
}

async function leerArticulo(candidato) {
  const articulo = await cargarArticulo(candidato.wikipedia);
  if (!articulo) return { aviso: 'el artículo enlazado no existe' };
  const { $ } = articulo;
  const infobox = $('#mw-content-text table.infobox').first();
  const campo = datosInfobox($, infobox);
  const texto = (...etiquetas) => {
    const celda = campo(...etiquetas);
    return celda ? textoCelda($, celda) || null : null;
  };

  const resumen = primerParrafo($);
  const esFutbolista =
    /f[uú]tbol/i.test(texto('Deporte') ?? '') || Boolean(campo('Posición')) || /futbolista/i.test(resumen ?? '');
  if (!esFutbolista) return { aviso: 'el artículo enlazado no es de un futbolista' };

  // Nacimiento: "Córdoba, Argentina <br> 20 de octubre de 1993 (33 años)"
  const celdaNacimiento = campo('Nacimiento');
  const fechaNacimiento = celdaNacimiento ? fechaIso(textoCelda($, celdaNacimiento)) : null;
  let lugarNacimiento = null;
  if (celdaNacimiento) {
    const partes = ($(celdaNacimiento).html() ?? '').split(/<br\s*\/?>/i);
    const lugar = limpiar(cheerio.load(partes[0] ?? '').text()).replace(/,$/, '');
    lugarNacimiento = lugar && partes.length > 1 && !fechaIso(lugar) ? lugar : null;
  }

  // Si la edad del plantel no calza con la del artículo, el enlace es de otra persona
  if (fechaNacimiento && candidato.edad != null && Math.abs(edadA(fechaNacimiento) - candidato.edad) > 1) {
    return { aviso: `el artículo enlazado parece de otra persona (edad ${edadA(fechaNacimiento)} y no ${candidato.edad})` };
  }

  const nacionalidades = paisesDeNacionalidad($, campo('Nacionalidad'));

  const posicionDetalle = texto('Posición');
  const posicion = POSICIONES.find(([regex]) => regex.test(normalizar(posicionDetalle ?? '')))?.[1] ?? null;

  // Foto: primera imagen del recuadro que no sea bandera, escudo ni uniforme
  let foto = null;
  const imagen = infobox
    .find('a.mw-file-description')
    .toArray()
    .find((a) => !IMAGEN_NO_FOTO.test(decodeURIComponent($(a).attr('href') ?? '')));
  if (imagen) {
    const archivo = tituloDesdeUrl($(imagen).attr('href'));
    const miniatura = ($(imagen).find('img').attr('src') ?? '').replace(/\?.*$/, '').replace(/^\/\//, 'https://');
    const { original, ...datos } = await datosDeFoto(archivo);
    // La leyenda es la fila siguiente, salvo que esa fila ya sea un título ("Datos personales")
    const filaLeyenda = $(imagen).closest('tr').next('tr');
    foto = {
      url: original ?? miniatura,
      miniatura: miniatura || null,
      leyenda: filaLeyenda.children('th').length === 0 ? limpiar(filaLeyenda.text()) || null : null,
      archivo,
      ...datos,
    };
  }

  return {
    articulo,
    datos: {
      nombreCompleto: texto('Nombre completo', 'Nombre de nacimiento'),
      apodo: texto('Apodo'),
      fechaNacimiento,
      lugarNacimiento,
      nacionalidades,
      altura: decimal(texto('Altura') ?? '') || null,
      peso: entero(texto('Peso') ?? ''),
      pieHabil: texto('Pie hábil', 'Lateralidad'),
      posicion,
      posicionDetalle,
      dorsal: entero(texto('Dorsal') ?? ''),
      clubActual: texto('Club'),
      debut: texto('Debut deportivo')?.replace(/(\S)\(/g, '$1 (') ?? null,
      golesEnClubes: entero(texto('Goles en clubes') ?? ''),
      trayectoria: trayectoria($, infobox),
      resumen,
      foto,
    },
  };
}

// ---------- 3. armado del perfil ----------

const idsUsados = new Set();
function idUnico(base) {
  let id = slug(base) || 'jugador';
  while (idsUsados.has(id)) id += '-2';
  idsUsados.add(id);
  return id;
}

async function crearPerfil(candidato) {
  const avisos = [];
  let lectura = null;
  if (candidato.wikipedia) {
    try {
      lectura = await leerArticulo(candidato);
      if (lectura.aviso) {
        avisos.push(lectura.aviso);
        lectura = null;
      }
    } catch (error) {
      avisos.push(`no se pudo leer el artículo: ${error.message}`);
    }
  }
  const d = lectura?.datos ?? {};
  const competiciones = [...candidato.competiciones].sort((a, b) => a - b);

  return {
    id: candidato.id,
    nombre: candidato.nombre,
    nombreCompleto: d.nombreCompleto ?? null,
    apodo: d.apodo ?? null,
    fechaNacimiento: d.fechaNacimiento ?? null,
    lugarNacimiento: d.lugarNacimiento ?? null,
    edad: d.fechaNacimiento ? edadA(d.fechaNacimiento) : (candidato.edad ?? null),
    nacionalidades: d.nacionalidades?.length ? d.nacionalidades : candidato.nacionalidad ? [candidato.nacionalidad] : [],
    altura: d.altura ?? null,
    peso: d.peso ?? null,
    pieHabil: d.pieHabil ?? null,
    posicion: candidato.posicion ?? d.posicion ?? null,
    posicionDetalle: d.posicionDetalle ?? null,
    dorsal: candidato.dorsal ?? d.dorsal ?? null,
    club: candidato.club ?? d.clubActual ?? null,
    clubId: candidato.clubId ?? null,
    clubCodigo: candidato.clubCodigo ?? null, // = codigo del club en ligas.json
    competiciones: competiciones.map((id) => ({ id, nombre: COMPETICIONES[id] ?? null })),
    debut: d.debut ?? null,
    golesEnClubes: d.golesEnClubes ?? null,
    trayectoria: d.trayectoria ?? [],
    resumen: d.resumen ?? null,
    foto: d.foto ?? null,
    estadisticas: candidato.estadisticas,
    wikipedia: lectura ? lectura.articulo.url : null,
    fuente: { nombre: 'Wikipedia en español', licencia: LICENCIA_WIKIPEDIA },
    avisos,
  };
}

async function main() {
  const inicio = Date.now();
  console.log('▶ Planteles de la Liga de Primera (Wikipedia)');
  await jugadoresDePrimera();
  console.log(`▶ Planteles de ${path.relative(process.cwd(), ENTRADA_LIGAS)}`);
  await jugadoresDeLigas();

  const lista = [...candidatos.values()].slice(0, LIMITE);
  // Ids asignados antes de las descargas en paralelo, para que no dependan del orden en que terminan
  for (const candidato of lista) {
    candidato.id = idUnico(candidato.idLiga ?? candidato.wikipedia ?? `${candidato.nombre} ${candidato.club ?? ''}`);
  }
  console.log(`▶ Creando ${lista.length} perfiles (${lista.filter((c) => c.wikipedia).length} con artículo en Wikipedia)`);

  let listos = 0;
  const perfiles = await enParalelo(lista, 4, async (candidato) => {
    const perfil = await crearPerfil(candidato);
    listos += 1;
    if (listos % 50 === 0 || listos === lista.length) console.log(`  · ${listos}/${lista.length}`);
    return perfil;
  });
  perfiles.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const totales = {
    perfiles: perfiles.length,
    conArticulo: perfiles.filter((p) => p.wikipedia).length,
    conFoto: perfiles.filter((p) => p.foto).length,
  };
  const salida = {
    generado: new Date().toISOString(),
    temporada: TEMPORADA,
    totales,
    licencias:
      'Textos y datos de Wikipedia: CC BY-SA 4.0. Cada foto tiene su propio autor y licencia (foto.autor y foto.licencia), que hay que mostrar junto a la imagen.',
    perfiles,
  };
  await mkdir(CARPETA, { recursive: true });
  await writeFile(SALIDA, `${JSON.stringify(salida, null, 2)}\n`);

  const http = resumenHttp();
  console.log(`\n✓ ${totales.perfiles} perfiles · ${totales.conArticulo} con artículo · ${totales.conFoto} con foto`);
  console.log(`Guardado en ${path.relative(process.cwd(), SALIDA)} en ${Math.round((Date.now() - inicio) / 1000)} s`);
  console.log(`Peticiones: ${http.peticiones} · desde caché: ${http.desdeCache} · bloqueadas por robots.txt: ${http.bloqueadasPorRobots}`);
}

await main();
