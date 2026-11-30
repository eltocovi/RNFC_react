// Scraping de las 7 competiciones del fútbol chileno (Primera, Ascenso, Femenina, Segunda, Copa Chile,
// Supercopa y Copa de la Liga). Lee los artículos de temporada de Wikipedia en español y los de cada club,
// y guarda clubes, posiciones, partidos, goleadores y planteles en <salida>/ligas.json
// (por defecto data/; el backend lo usa como seed)
//
// Uso: npm run scraping:ligas -- [--temporada 2026] [--liga 2] [--sin-planteles] [--salida carpeta] [--refrescar]
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { resumenHttp } from './lib/http.mjs';
import { entero, fechaIso, hora, marcador, normalizar, sinMarcas, slug } from './lib/texto.mjs';
import {
  LICENCIA_WIKIPEDIA,
  cargarArticulo,
  clubesDeTablaInformacion,
  columna,
  enlaceArticulo,
  enlacesArticulos,
  filaEncabezado,
  paisDeBandera,
  plantillaDeClub,
  tablaAGrilla,
  tablasConSeccion,
  textoCelda,
} from './lib/wikipedia.mjs';

function argumento(nombre, porDefecto) {
  const indice = process.argv.indexOf(nombre);
  return indice >= 0 && process.argv[indice + 1] ? process.argv[indice + 1] : porDefecto;
}

const TEMPORADA = Number(argumento('--temporada', new Date().getFullYear()));
const SOLO_LIGA = argumento('--liga', null);
const SIN_PLANTELES = process.argv.includes('--sin-planteles');
const CARPETA_SALIDA = path.resolve(argumento('--salida', path.join(import.meta.dirname, '../../data')));
const SALIDA = path.join(CARPETA_SALIDA, 'ligas.json');

// Mismos ids que las competiciones de la app (src/services/estadisticas.ts)
const LIGAS = [
  { id: 1, nombre: 'Liga de Primera', tipo: 'Liga', genero: 'masculino', articulo: `Liga de Primera ${TEMPORADA}` },
  { id: 2, nombre: 'Liga de Ascenso', tipo: 'Liga', genero: 'masculino', articulo: `Liga de Ascenso de Chile ${TEMPORADA}` },
  { id: 3, nombre: 'Liga Femenina', tipo: 'Liga', genero: 'femenino', articulo: `Liga Femenina de Chile ${TEMPORADA}` },
  { id: 4, nombre: 'Liga de Segunda', tipo: 'Liga', genero: 'masculino', articulo: `Segunda División Profesional de Chile ${TEMPORADA}` },
  { id: 5, nombre: 'Copa Chile', tipo: 'Copa', genero: 'masculino', articulo: `Copa Chile ${TEMPORADA}` },
  { id: 6, nombre: 'Supercopa de Chile', tipo: 'Copa', genero: 'masculino', articulo: `Supercopa de Chile ${TEMPORADA}` },
  { id: 7, nombre: 'Copa de la Liga', tipo: 'Copa', genero: 'masculino', articulo: `Copa de la Liga de Chile ${TEMPORADA}` },
];

// En la tabla de equipos participantes también hay enlaces a competiciones
// ("Liga de Primera 2026", "Copa Chile 2025"...) que no son clubes
function esCompeticion(enlace) {
  const texto = `${enlace.texto} ${enlace.titulo}`;
  return /\b(19|20)\d{2}\b/.test(texto) || /^(copa|liga|campeonato|supercopa|primera|segunda|torneo)\b/i.test(enlace.texto);
}

// ---------- registro de clubes de una liga ----------

function crearRegistroClubes() {
  const clubes = [];
  const alias = new Map();

  const clave = (texto) => normalizar(sinMarcas(texto ?? ''));
  const agregarAlias = (club, texto) => {
    const k = clave(texto);
    if (k && !alias.has(k)) alias.set(k, club);
  };

  function buscar(texto, enlace) {
    if (enlace?.existe) {
      const porArticulo = clubes.find((club) => club.wikipedia === enlace.titulo);
      if (porArticulo) return porArticulo;
    }
    const k = clave(texto);
    if (!k) return null;
    if (alias.has(k)) return alias.get(k);
    // Nombre parcial único: "San Luis" -> "San Luis de Quillota"
    const parciales = new Set([...alias].filter(([a]) => a.includes(k) || k.includes(a)).map(([, club]) => club));
    if (parciales.size === 1) {
      const [club] = parciales;
      agregarAlias(club, texto);
      return club;
    }
    return null;
  }

  function registrar(datos, { participante = true } = {}) {
    const nombre = sinMarcas(datos.nombre);
    const existente = buscar(nombre, datos.wikipedia ? { titulo: datos.wikipedia, existe: true } : null);
    if (existente) {
      for (const [campo, valor] of Object.entries(datos)) {
        if (existente[campo] == null && valor != null) existente[campo] = valor;
      }
      if (participante) existente.participante = true;
      agregarAlias(existente, nombre);
      return existente;
    }
    let id = slug(nombre);
    while (clubes.some((club) => club.id === id)) id += '-2';
    const club = {
      id,
      nombre,
      wikipedia: datos.wikipedia ?? null,
      entrenador: datos.entrenador ?? null,
      estadio: datos.estadio ?? null,
      capacidad: datos.capacidad ?? null,
      ciudad: datos.ciudad ?? null,
      participante,
    };
    clubes.push(club);
    agregarAlias(club, nombre);
    if (club.wikipedia) agregarAlias(club, club.wikipedia);
    return club;
  }

  // Equipos que aparecen solo en un partido (ej. rival de otra división en una promoción)
  const buscarORegistrar = (texto, enlace) =>
    buscar(texto, enlace) ??
    registrar({ nombre: texto, wikipedia: enlace?.existe ? enlace.titulo : null }, { participante: false });

  return { clubes, registrar, buscar, buscarORegistrar };
}

// ---------- extracción de cada tipo de tabla ----------

function extraerPosiciones($, tablas, registro) {
  const posiciones = [];
  const partidosDeMatriz = [];

  for (const { tabla, seccion } of tablas) {
    const grilla = tablaAGrilla($, tabla);
    const indice = filaEncabezado(grilla, ['Equipo', ['Pts', 'Pts.'], 'PJ']);
    if (indice < 0) continue;
    const enc = grilla[indice];
    const c = {
      posicion: Math.max(0, columna(enc, ['Pos.', 'Pos'])),
      equipo: columna(enc, 'Equipo'),
      puntos: columna(enc, ['Pts', 'Pts.']),
      pj: columna(enc, 'PJ'),
      pg: columna(enc, ['PG', 'G']),
      pe: columna(enc, ['PE', 'E']),
      pp: columna(enc, ['PP', 'P']),
      gf: columna(enc, 'GF'),
      gc: columna(enc, 'GC'),
    };
    const grupo = seccion.at(-1) ?? 'Clasificación';
    const valor = (fila, col) => (col >= 0 ? entero(fila[col]?.texto) : null);
    const filasClubes = [];

    for (const fila of grilla.slice(indice + 1)) {
      const posicion = valor(fila, c.posicion);
      const celdaEquipo = fila[c.equipo];
      if (posicion == null || !celdaEquipo?.texto) continue;
      const club = registro.buscarORegistrar(celdaEquipo.texto, enlaceArticulo($, celdaEquipo.el));
      filasClubes.push({ club, fila });
      posiciones.push({
        id: posiciones.length + 1,
        grupo,
        posicion,
        club: club.nombre,
        clubId: club.id,
        pj: valor(fila, c.pj),
        pg: valor(fila, c.pg),
        pe: valor(fila, c.pe),
        pp: valor(fila, c.pp),
        gf: valor(fila, c.gf),
        gc: valor(fila, c.gc),
        puntos: valor(fila, c.puntos),
        ultimosResultados: [],
      });
    }

    // Algunas tablas de grupo traen la matriz de resultados: fila = local, columna = visita
    enc.forEach((celda, k) => {
      if (k <= c.equipo || !celda?.encabezado || !/^[A-ZÁÉÍÓÚÑ]{2,4}$/.test(celda.texto)) return;
      const visita = registro.buscar(celda.texto, enlaceArticulo($, celda.el));
      if (!visita) return;
      for (const { club: local, fila } of filasClubes) {
        const resultado = marcador(fila[k]?.texto);
        if (!resultado || local === visita) continue;
        partidosDeMatriz.push({ fase: grupo, jornada: null, fecha: null, hora: null, local, visita, resultado, estadio: null, estadoTexto: '' });
      }
    });
  }
  return { posiciones, partidosDeMatriz };
}

// Tablas "Fecha N" con columnas Local | Resultado | Visita | Estadio | Fecha | Hora
function extraerFixture($, tablas, registro) {
  const partidos = [];
  for (const { tabla, seccion } of tablas) {
    const grilla = tablaAGrilla($, tabla);
    const indice = filaEncabezado(grilla, ['Local', 'Resultado', 'Visita']);
    if (indice < 0) continue;
    const enc = grilla[indice];
    const c = {
      local: columna(enc, 'Local'),
      resultado: columna(enc, 'Resultado'),
      visita: columna(enc, 'Visita'),
      estadio: columna(enc, 'Estadio'),
      fecha: columna(enc, 'Fecha'),
      hora: columna(enc, 'Hora'),
    };
    const titulo = grilla.slice(0, indice).map((fila) => fila[0]?.texto ?? '').join(' ');
    const numeroFecha = titulo.match(/fecha\s*(\d+)/i);

    for (const fila of grilla.slice(indice + 1)) {
      const celdaLocal = fila[c.local];
      const celdaVisita = fila[c.visita];
      if (!celdaLocal?.texto || !celdaVisita?.texto || celdaLocal === celdaVisita) continue;
      const textoResultado = fila[c.resultado]?.texto ?? '';
      partidos.push({
        fase: seccion.join(' / '),
        jornada: numeroFecha ? Number(numeroFecha[1]) : null,
        fecha: c.fecha >= 0 ? fechaIso(fila[c.fecha]?.texto, TEMPORADA) : null,
        hora: c.hora >= 0 ? hora(fila[c.hora]?.texto) : null,
        local: registro.buscarORegistrar(celdaLocal.texto, enlaceArticulo($, celdaLocal.el)),
        visita: registro.buscarORegistrar(celdaVisita.texto, enlaceArticulo($, celdaVisita.el)),
        resultado: marcador(textoResultado),
        estadio: c.estadio >= 0 ? fila[c.estadio]?.texto || null : null,
        estadoTexto: textoResultado,
      });
    }
  }
  return partidos;
}

// Recuadros de partido de las fases finales (plantilla "Partido" de Wikipedia)
function extraerPartidosDestacados($, tablas, registro) {
  const partidos = [];
  for (const { tabla, seccion } of tablas) {
    if (!$(tabla).hasClass('vevent')) continue;
    const celdas = $(tabla).find('> tbody > tr, > tr').first().children('td, th').toArray();
    if (celdas.length < 4) continue;
    const [celdaFecha, celdaLocal, celdaResultado, celdaVisita, celdaEstadio] = celdas;
    const textoFecha = textoCelda($, celdaFecha);
    const textoLocal = textoCelda($, celdaLocal);
    const textoVisita = textoCelda($, celdaVisita);
    if (!textoLocal || !textoVisita) continue;
    const textoResultado = textoCelda($, celdaResultado);
    partidos.push({
      fase: seccion.join(' / '),
      jornada: null,
      fecha: fechaIso(textoFecha, TEMPORADA),
      hora: hora(textoFecha) ?? hora(textoCelda($, $(tabla).find('tr').eq(1).children().first())),
      local: registro.buscarORegistrar(textoLocal, enlaceArticulo($, celdaLocal)),
      visita: registro.buscarORegistrar(textoVisita, enlaceArticulo($, celdaVisita)),
      resultado: marcador(textoResultado),
      estadio: celdaEstadio ? textoCelda($, celdaEstadio).replace(/,$/, '') || null : null,
      estadoTexto: textoResultado,
    });
  }
  return partidos;
}

function extraerGoleadores($, tablas, registro) {
  for (const { tabla } of tablas) {
    const grilla = tablaAGrilla($, tabla);
    const indice = filaEncabezado(grilla, ['Jugador', ['Equipo', 'Club'], 'Goles']);
    if (indice < 0) continue;
    const enc = grilla[indice];
    const c = {
      jugador: columna(enc, 'Jugador'),
      equipo: columna(enc, ['Equipo', 'Club']),
      goles: columna(enc, 'Goles'),
      partidos: columna(enc, ['Part.', 'PJ', 'Partidos']),
    };
    const filas = grilla
      .slice(indice + 1)
      .filter((fila) => fila[c.jugador]?.texto && entero(fila[c.goles]?.texto) != null)
      .map((fila) => {
        const enlace = enlaceArticulo($, fila[c.jugador].el);
        const celdaEquipo = fila[c.equipo];
        const club = celdaEquipo?.texto ? registro.buscarORegistrar(celdaEquipo.texto, enlaceArticulo($, celdaEquipo.el)) : null;
        return {
          jugador: fila[c.jugador].texto,
          wikipedia: enlace?.existe ? enlace.titulo : null,
          nacionalidad: paisDeBandera($, fila[c.jugador].el),
          club: club?.nombre ?? null,
          clubId: club?.id ?? null,
          goles: entero(fila[c.goles].texto),
          partidos: c.partidos >= 0 ? entero(fila[c.partidos]?.texto) : null,
        };
      })
      .sort((a, b) => b.goles - a.goles);

    // Ranking de competición: empatados comparten puesto (1, 2, 2, 4...)
    return filas.map((fila, i) => ({
      posicion: filas.findIndex((otra) => otra.goles === fila.goles) + 1,
      id: i + 1,
      ...fila,
    }));
  }
  return [];
}

// ---------- armado de cada liga ----------

function estadoPartido(resultado, texto) {
  if (resultado) return 'Finalizado';
  if (/susp/i.test(texto)) return 'Suspendido';
  if (/post|aplaz|reprog/i.test(texto)) return 'Postergado';
  return 'Programado';
}

function ultimosResultados(partidos, clubId) {
  return partidos
    .filter((p) => p.fecha && p.golesLocal != null && (p.localId === clubId || p.visitaId === clubId))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(-5)
    .map((p) => {
      const propios = p.localId === clubId ? p.golesLocal : p.golesVisita;
      const rival = p.localId === clubId ? p.golesVisita : p.golesLocal;
      return propios > rival ? 'V' : propios < rival ? 'D' : 'E';
    });
}

async function scrapearLiga(liga) {
  const avisos = [];
  console.log(`\n▶ ${liga.nombre}: ${liga.articulo}`);
  const articulo = await cargarArticulo(liga.articulo);
  if (!articulo) {
    console.warn(`  ✗ No existe el artículo "${liga.articulo}" en Wikipedia`);
    return { id: liga.id, nombre: liga.nombre, tipo: liga.tipo, temporada: TEMPORADA, error: 'Artículo no encontrado' };
  }
  const { $ } = articulo;
  const tablas = tablasConSeccion($);
  const registro = crearRegistroClubes();

  // Clubes: tabla "Información" o, en las copas, la tabla de equipos participantes
  for (const club of clubesDeTablaInformacion($, tablas)) registro.registrar(club);
  if (registro.clubes.length === 0) {
    const participantes = tablas.find(({ seccion }) => seccion.some((s) => /equipos participantes/i.test(s)));
    if (participantes) {
      for (const enlace of enlacesArticulos($, participantes.tabla)) {
        if (enlace.existe && !esCompeticion(enlace)) {
          registro.registrar({ nombre: enlace.texto, wikipedia: enlace.titulo });
        }
      }
    }
  }
  if (registro.clubes.length === 0) avisos.push('No se encontró la tabla de clubes');

  const { posiciones, partidosDeMatriz } = extraerPosiciones($, tablas, registro);
  const crudos = [
    ...extraerFixture($, tablas, registro),
    ...extraerPartidosDestacados($, tablas, registro),
    ...partidosDeMatriz,
  ];
  const partidos = crudos.map((p, i) => ({
    id: i + 1,
    fase: p.fase,
    jornada: p.jornada,
    fecha: p.fecha,
    hora: p.hora,
    local: p.local.nombre,
    localId: p.local.id,
    visita: p.visita.nombre,
    visitaId: p.visita.id,
    golesLocal: p.resultado?.golesLocal ?? null,
    golesVisita: p.resultado?.golesVisita ?? null,
    penales: p.resultado?.penales ?? null,
    marcador: p.resultado ? `${p.resultado.golesLocal} - ${p.resultado.golesVisita}` : 'vs',
    estadio: p.estadio,
    estado: estadoPartido(p.resultado, p.estadoTexto),
  }));
  for (const fila of posiciones) fila.ultimosResultados = ultimosResultados(partidos, fila.clubId);

  const goleadores = extraerGoleadores($, tablas, registro);
  if (partidos.length === 0) avisos.push('El artículo no trae resultados de partidos');
  if (goleadores.length === 0) avisos.push('El artículo no trae tabla de goleadores');
  if (tablas.some(({ seccion }) => seccion.some((s) => /fase eliminatoria|play-?offs/i.test(s)))) {
    avisos.push('La fase eliminatoria viene como cuadro (llaves) y sus partidos no se extraen');
  }

  // Recuadro "Campeón <club>" que Wikipedia pone al cierre de la temporada
  const recuadroCampeon = tablas.find(({ tabla }) => /^campe[oó]n/i.test(textoCelda($, tabla)));
  const enlaceCampeon = recuadroCampeon ? enlaceArticulo($, recuadroCampeon.tabla) : null;
  const campeon = enlaceCampeon ? registro.buscar(enlaceCampeon.texto, enlaceCampeon) : null;

  // Planteles: sección "Plantilla" del artículo de cada club
  const jugadores = [];
  if (!SIN_PLANTELES) {
    for (const club of registro.clubes.filter((c) => c.participante)) {
      if (!club.wikipedia) {
        avisos.push(`${club.nombre}: sin artículo en Wikipedia, no hay plantel`);
        continue;
      }
      try {
        const articuloClub = await cargarArticulo(club.wikipedia);
        const plantilla = articuloClub ? plantillaDeClub(articuloClub, TEMPORADA, liga.genero) : { jugadores: [], motivo: 'artículo no encontrado' };
        if (plantilla.jugadores.length === 0) avisos.push(`${club.nombre}: ${plantilla.motivo}`);
        for (const jugador of plantilla.jugadores) jugadores.push({ ...jugador, club: club.nombre, clubId: club.id });
        console.log(`  · ${club.nombre}: ${plantilla.jugadores.length} jugadores${plantilla.motivo ? ` (${plantilla.motivo})` : ''}`);
      } catch (error) {
        avisos.push(`${club.nombre}: ${error.message}`);
      }
    }
  }

  // Ids estables: el título del artículo del jugador, o nombre + club
  const usados = new Set();
  const jugadoresConId = jugadores.map((jugador) => {
    let id = slug(jugador.wikipedia ?? `${jugador.nombre} ${jugador.clubId}`);
    while (usados.has(id)) id += '-2';
    usados.add(id);
    return { id, ...jugador };
  });

  // Unir cada goleador con su jugador del plantel
  for (const goleador of goleadores) {
    const jugador =
      jugadoresConId.find((j) => goleador.wikipedia && j.wikipedia === goleador.wikipedia) ??
      jugadoresConId.find((j) => j.clubId === goleador.clubId && normalizar(j.nombre) === normalizar(goleador.jugador));
    goleador.jugadorId = jugador?.id ?? null;
  }

  // codigo: clave estable del club entre ligas y temporadas (la usa el seed del backend).
  // Sale del título del artículo; los equipos femeninos tienen artículo propio "(femenino)"
  const clubes = registro.clubes.map(({ participante, ...club }) => ({
    codigo: slug(club.wikipedia ?? `${club.nombre}${liga.genero === 'femenino' ? ' femenino' : ''}`),
    ...club,
    participante,
  }));
  const resumen = {
    clubes: clubes.filter((c) => c.participante).length,
    posiciones: posiciones.length,
    partidos: partidos.length,
    goleadores: goleadores.length,
    jugadores: jugadoresConId.length,
  };
  console.log(`  ✓ ${Object.entries(resumen).map(([k, v]) => `${v} ${k}`).join(', ')}`);

  return {
    id: liga.id,
    nombre: liga.nombre,
    tipo: liga.tipo,
    genero: liga.genero,
    temporada: TEMPORADA,
    fuente: { titulo: articulo.titulo, url: articulo.url, licencia: LICENCIA_WIKIPEDIA },
    campeon: campeon ? { club: campeon.nombre, clubId: campeon.id } : null,
    resumen,
    clubes,
    posiciones,
    partidos,
    goleadores,
    jugadores: jugadoresConId,
    avisos,
  };
}

async function main() {
  const inicio = Date.now();
  const ligas = LIGAS.filter((liga) => !SOLO_LIGA || String(liga.id) === SOLO_LIGA);
  const resultado = [];
  for (const liga of ligas) {
    try {
      resultado.push(await scrapearLiga(liga));
    } catch (error) {
      console.error(`  ✗ ${liga.nombre}: ${error.message}`);
      resultado.push({ id: liga.id, nombre: liga.nombre, tipo: liga.tipo, temporada: TEMPORADA, error: error.message });
    }
  }

  const salida = {
    generado: new Date().toISOString(),
    temporada: TEMPORADA,
    fuente: 'Wikipedia en español',
    licencia: `${LICENCIA_WIKIPEDIA}: al mostrar estos datos hay que citar a Wikipedia como fuente`,
    ligas: resultado,
  };
  await mkdir(path.dirname(SALIDA), { recursive: true });
  await writeFile(SALIDA, `${JSON.stringify(salida, null, 2)}\n`);

  const http = resumenHttp();
  console.log(`\nGuardado en ${path.relative(process.cwd(), SALIDA)} en ${Math.round((Date.now() - inicio) / 1000)} s`);
  console.log(`Peticiones: ${http.peticiones} · desde caché: ${http.desdeCache} · bloqueadas por robots.txt: ${http.bloqueadasPorRobots}`);
  if (http.bloqueadasPorRobots > 0) process.exitCode = 1;
}

await main();
