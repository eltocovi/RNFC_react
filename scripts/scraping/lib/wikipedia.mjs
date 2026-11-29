// Lectura de artículos de Wikipedia en español: descarga el HTML de /wiki/<Título>
// (la ruta que robots.txt permite) y ofrece ayudas para recorrer sus tablas
import * as cheerio from 'cheerio';
import { obtener } from './http.mjs';
import { entero, limpiar, normalizar } from './texto.mjs';

export const WIKIPEDIA = 'https://es.wikipedia.org';
export const LICENCIA_WIKIPEDIA = 'CC BY-SA 4.0';

// Espacios de nombres que no son artículos
const NO_ARTICULOS = /^(Archivo|File|Imagen|Plantilla|Template|Categoría|Category|Especial|Special|Ayuda|Wikipedia|Usuario|Portal|Módulo|Discusión|MediaWiki):/i;

export function urlArticulo(titulo) {
  const ruta = encodeURIComponent(titulo.replaceAll(' ', '_')).replace(/%2F/g, '/').replace(/%3A/g, ':');
  return `${WIKIPEDIA}/wiki/${ruta}`;
}

// "https://es.wikipedia.org/wiki/Club_de_Deportes_Cobreloa" -> "Club de Deportes Cobreloa"
export function tituloDesdeUrl(href = '') {
  const coincidencia = href.match(/\/wiki\/([^?#]+)/);
  if (!coincidencia) return null;
  try {
    return decodeURIComponent(coincidencia[1]).replaceAll('_', ' ');
  } catch {
    return coincidencia[1].replaceAll('_', ' ');
  }
}

// Descarga y parsea un artículo. Devuelve null si no existe
export async function cargarArticulo(titulo) {
  const url = urlArticulo(titulo);
  const html = await obtener(url);
  if (html == null) return null;
  const $ = cheerio.load(html);
  const canonica = $('link[rel="canonical"]').attr('href') ?? url;
  return { $, url: canonica, titulo: tituloDesdeUrl(canonica) ?? titulo };
}

// Primer enlace a un artículo dentro del elemento.
// existe = false cuando es un enlace rojo (el artículo aún no está escrito)
export function enlaceArticulo($, elemento) {
  for (const a of $(elemento).find('a[href*="/wiki/"]').toArray()) {
    const href = $(a).attr('href') ?? '';
    if ($(a).closest('.flagicon, .mw-file-description, sup.reference').length) continue;
    const titulo = tituloDesdeUrl(href);
    if (!titulo || NO_ARTICULOS.test(titulo)) continue;
    const existe = !$(a).hasClass('new') && !href.includes('redlink=1');
    return { titulo, existe, texto: limpiar($(a).text()) };
  }
  return null;
}

// Todos los enlaces a artículos existentes dentro del elemento
export function enlacesArticulos($, elemento) {
  return $(elemento)
    .find('a[href*="/wiki/"]')
    .toArray()
    .filter((a) => !$(a).closest('.flagicon, .mw-file-description, sup.reference').length)
    .map((a) => ({ titulo: tituloDesdeUrl($(a).attr('href')), texto: limpiar($(a).text()), existe: !$(a).hasClass('new') }))
    .filter((enlace) => enlace.titulo && !NO_ARTICULOS.test(enlace.titulo));
}

// País de una bandera: title/alt "Bandera de Chile" -> "Chile"
export function paisDeBandera($, elemento) {
  const bandera = $(elemento).find('.flagicon a[title], .flagicon img[alt], a[title^="Bandera"], img[alt^="Bandera"]').first();
  const texto = bandera.attr('title') || bandera.attr('alt') || '';
  const pais = texto.replace(/^Bandera\s+(de\s+la\s+|del\s+|de\s+los\s+|de\s+las\s+|de\s+)?/i, '').trim();
  return pais || null;
}

// Texto visible de una celda, sin claves de orden, notas ni elementos ocultos
export function textoCelda($, elemento) {
  const copia = $(elemento).clone();
  copia.find('style, link, sup.reference, .sortkey, .reference, [style*="display:none"], [style*="display: none"]').remove();
  return limpiar(copia.text());
}

/**
 * Convierte una tabla HTML en una grilla fila x columna, repitiendo las celdas
 * que ocupan varias filas o columnas (rowspan / colspan).
 * Cada celda: { el, texto, encabezado }
 */
export function tablaAGrilla($, tabla) {
  const filas = $(tabla).find('> tbody > tr, > thead > tr, > tr').toArray();
  const pendientes = [];
  return filas.map((tr) => {
    const fila = [];
    let columna = 0;
    const ocuparPendientes = () => {
      while (pendientes[columna]?.restantes > 0) {
        fila[columna] = pendientes[columna].celda;
        pendientes[columna].restantes -= 1;
        columna += 1;
      }
    };

    for (const td of $(tr).children('th, td').toArray()) {
      ocuparPendientes();
      const colspan = Math.max(1, Number($(td).attr('colspan')) || 1);
      const rowspan = Math.max(1, Number($(td).attr('rowspan')) || 1);
      const celda = { el: td, texto: textoCelda($, td), encabezado: td.tagName === 'th' };
      for (let k = 0; k < colspan; k += 1) {
        fila[columna] = celda;
        if (rowspan > 1) pendientes[columna] = { celda, restantes: rowspan - 1 };
        columna += 1;
      }
    }
    for (let k = columna; k < pendientes.length; k += 1) {
      if (pendientes[k]?.restantes > 0) {
        fila[k] = pendientes[k].celda;
        pendientes[k].restantes -= 1;
      }
    }
    return fila;
  });
}

/**
 * Tablas del artículo en orden, con la ruta de títulos de sección en que están
 * (ej. ["Resultados", "Primera rueda"]). anidadas = incluir tablas dentro de otras tablas
 */
export function tablasConSeccion($, { anidadas = false } = {}) {
  const ruta = [];
  const tablas = [];
  // El contenido es el .mw-parser-output directo; hay otros chicos (ej. el indicador de "artículo destacado")
  const contenido = $('#mw-content-text > .mw-parser-output').first();
  (contenido.length ? contenido : $('.mw-parser-output').first())
    .find('.mw-heading, h2, h3, h4, table')
    .each((_, el) => {
      const $el = $(el);
      if (/^h[2-4]$/.test(el.tagName)) {
        if ($el.parent().is('.mw-heading')) return; // ya se contó por el contenedor
        ruta.splice(Number(el.tagName[1]) - 2, Infinity, limpiar($el.text()));
        return;
      }
      if ($el.is('.mw-heading')) {
        const titulo = $el.find('h2, h3, h4').first();
        if (!titulo.length) return;
        ruta.splice(Number(titulo[0].tagName[1]) - 2, Infinity, limpiar(titulo.text()));
        return;
      }
      if (!anidadas && $el.parents('table').length) return;
      tablas.push({ tabla: el, seccion: [...ruta] });
    });
  return tablas;
}

// Índice de la fila de encabezado que contiene todas las etiquetas pedidas
export function filaEncabezado(grilla, etiquetas) {
  return grilla.findIndex((fila) => {
    const textos = fila.map((celda) => normalizar(celda?.texto ?? ''));
    return etiquetas.every((etiqueta) => textos.some((texto) => coincideEtiqueta(texto, etiqueta)));
  });
}

function coincideEtiqueta(texto, etiqueta) {
  const opciones = Array.isArray(etiqueta) ? etiqueta : [etiqueta];
  return opciones.some((opcion) => texto === normalizar(opcion));
}

// Columna cuyo encabezado coincide con alguna de las etiquetas (-1 si no existe)
export function columna(filaEnc, etiquetas) {
  return filaEnc.findIndex((celda) => coincideEtiqueta(normalizar(celda?.texto ?? ''), etiquetas));
}

// ---------- extracciones compartidas por los dos scripts ----------

const POSICION_POR_SIGLA = {
  POR: 'Arquero',
  ARQ: 'Arquero',
  DEF: 'Defensa',
  MED: 'Mediocampista',
  MC: 'Mediocampista',
  DEL: 'Delantero',
};

const POSICION_POR_GRUPO = [
  [/porter|arquer|guardamet/, 'Arquero'],
  [/defens/, 'Defensa'],
  [/medio|centrocamp|volante/, 'Mediocampista'],
  [/delanter/, 'Delantero'],
];

// Tabla "Información" de una temporada: Equipo | Entrenador | Estadio | Capacidad ...
export function clubesDeTablaInformacion($, tablas) {
  for (const { tabla } of tablas) {
    const grilla = tablaAGrilla($, tabla);
    const indice = filaEncabezado(grilla, ['Equipo', 'Estadio']);
    if (indice < 0) continue;
    const enc = grilla[indice];
    const cEquipo = columna(enc, 'Equipo');
    const cEntrenador = columna(enc, ['Entrenador', 'Director técnico', 'DT']);
    const cEstadio = columna(enc, 'Estadio');
    const cCapacidad = columna(enc, 'Capacidad');
    const cCiudad = columna(enc, ['Ciudad', 'Comuna']);

    return grilla
      .slice(indice + 1)
      .filter((fila) => fila[cEquipo] && !fila[cEquipo].encabezado && fila[cEquipo].texto)
      .map((fila) => {
        const enlace = enlaceArticulo($, fila[cEquipo].el);
        return {
          nombre: fila[cEquipo].texto,
          wikipedia: enlace?.existe ? enlace.titulo : null,
          entrenador: cEntrenador >= 0 ? fila[cEntrenador]?.texto || null : null,
          estadio: cEstadio >= 0 ? fila[cEstadio]?.texto || null : null,
          capacidad: cCapacidad >= 0 ? entero(fila[cCapacidad]?.texto) : null,
          ciudad: cCiudad >= 0 ? fila[cCiudad]?.texto || null : null,
        };
      });
  }
  return [];
}

/**
 * Plantel de un club desde su artículo (sección "Plantilla <temporada>").
 * genero = 'femenino' exige que el recuadro diga "Jugadoras" (evita tomar el plantel masculino)
 * Devuelve { jugadores, seccion } o { jugadores: [], motivo }
 */
export function plantillaDeClub(articulo, temporada, genero = 'masculino') {
  const { $ } = articulo;
  const candidatas = tablasConSeccion($, { anidadas: true }).filter(({ seccion }) =>
    seccion.some((titulo) => /^plant(illa|el)/i.test(titulo)),
  );
  if (candidatas.length === 0) return { jugadores: [], motivo: 'el artículo no tiene sección de plantilla' };

  // Preferir la sección del año pedido ("Plantilla 2026")
  const delAnio = candidatas.filter(({ seccion }) => seccion.some((t) => t.includes(String(temporada))));
  const elegidas = delAnio.length > 0 ? delAnio : candidatas;

  for (const { tabla, seccion } of elegidas) {
    const grilla = tablaAGrilla($, tabla);
    const indice = filaEncabezado(grilla, ['Nombre', ['Pos.', 'Pos']]);
    if (indice < 0) continue;

    const recuadro = $(tabla).closest('table.toccolours');
    const titulo = normalizar(recuadro.find('th').first().text());
    if (genero === 'femenino' && !titulo.includes('jugadoras')) {
      return { jugadores: [], motivo: 'la plantilla del artículo no es del equipo femenino' };
    }
    if (genero === 'masculino' && titulo.includes('jugadoras')) {
      return { jugadores: [], motivo: 'la plantilla del artículo es del equipo femenino' };
    }

    const enc = grilla[indice];
    const cNumero = columna(enc, ['N.º', 'Nº', 'N°', 'Núm.', 'Dorsal']);
    const cPosicion = columna(enc, ['Pos.', 'Pos']);
    const cNombre = columna(enc, 'Nombre');
    const cEdad = columna(enc, 'Edad');
    let grupo = null;
    const jugadores = [];

    for (const fila of grilla.slice(indice + 1)) {
      // Filas "Porteros", "Defensas"... (una sola celda a lo ancho) separan los grupos de posición
      if (fila.length > 2 && new Set(fila.filter(Boolean)).size === 1) {
        const texto = normalizar(fila[0].texto);
        grupo = POSICION_POR_GRUPO.find(([regex]) => regex.test(texto))?.[1] ?? grupo;
        continue;
      }
      const celdaNombre = fila[cNombre];
      if (!celdaNombre || celdaNombre.encabezado || !celdaNombre.texto) continue;

      const enlace = enlaceArticulo($, celdaNombre.el);
      const sigla = (fila[cPosicion]?.texto ?? '').replace(/[^A-Za-z]/g, '').toUpperCase();
      // La nacionalidad está en la columna sin título que tiene la bandera
      const celdaBandera = fila.find((celda, i) => i !== cNombre && celda && $(celda.el).find('.flagicon').length && i < cNombre);
      jugadores.push({
        nombre: celdaNombre.texto.replace(/\s*\(.*?\)\s*$/, '').replace(/\s*[‡†*]+$/, ''),
        wikipedia: enlace?.existe ? enlace.titulo : null,
        dorsal: cNumero >= 0 ? entero(fila[cNumero]?.texto) : null,
        posicion: POSICION_POR_SIGLA[sigla] ?? grupo,
        nacionalidad: celdaBandera ? paisDeBandera($, celdaBandera.el) : null,
        edad: cEdad >= 0 ? entero(fila[cEdad]?.texto) : null,
      });
    }
    if (jugadores.length > 0) return { jugadores, seccion: seccion.join(' / ') };
  }
  return { jugadores: [], motivo: 'no se encontró la tabla de la plantilla' };
}
