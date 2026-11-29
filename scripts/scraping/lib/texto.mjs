// Utilidades para limpiar y convertir el texto que sale de las páginas

// Minúsculas, sin tildes y con espacios simples: para comparar nombres
export function normalizar(texto = '') {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // marcas diacríticas (tildes) que deja NFD
    .replace(/\s+/g, ' ')
    .trim();
}

// "Club de Deportes Cobreloa" -> "club-de-deportes-cobreloa"
export function slug(texto = '') {
  return normalizar(texto)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Espacios raros de Wikipedia (&nbsp;, espacio fino, espacio estrecho) a espacio normal
const ESPACIOS_RAROS = new RegExp(`[${String.fromCharCode(0xa0, 0x2009, 0x202f)}]`, 'g');

export function limpiar(texto = '') {
  return texto.replace(ESPACIOS_RAROS, ' ').replace(/\s+/g, ' ').trim();
}

// "12 102" -> 12102, "−7" -> -7, "+6" -> 6. null si no hay número
export function entero(texto = '') {
  const limpio = limpiar(texto).replace(/[−–]/g, '-');
  const coincidencia = limpio.match(/-?\d[\d .]*/);
  if (!coincidencia) return null;
  const numero = Number(coincidencia[0].replace(/[ .]/g, ''));
  return Number.isFinite(numero) ? numero : null;
}

// "1,80 m" -> 1.8
export function decimal(texto = '') {
  const coincidencia = limpiar(texto).match(/\d+(?:[.,]\d+)?/);
  return coincidencia ? Number(coincidencia[0].replace(',', '.')) : null;
}

const MESES = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

// "20 de octubre de 1993" -> "1993-10-20". Si falta el año se usa anioPorDefecto
export function fechaIso(texto = '', anioPorDefecto = null) {
  const coincidencia = normalizar(texto).match(/(\d{1,2})\.?\s*(?:°|º)?\s*de\s+([a-z]+)(?:\s+(?:de|del)\s+(\d{4}))?/);
  if (!coincidencia) return null;
  const mes = MESES[coincidencia[2]];
  const anio = coincidencia[3] ? Number(coincidencia[3]) : anioPorDefecto;
  if (!mes || !anio) return null;
  return `${anio}-${String(mes).padStart(2, '0')}-${coincidencia[1].padStart(2, '0')}`;
}

// "18:30" -> "18:30"
export function hora(texto = '') {
  const coincidencia = limpiar(texto).match(/\b(\d{1,2}):(\d{2})\b/);
  return coincidencia ? `${coincidencia[1].padStart(2, '0')}:${coincidencia[2]}` : null;
}

// "1-1", "0:0 (5:4 p.)", "2–0" -> { golesLocal, golesVisita, penales }
export function marcador(texto = '') {
  const limpio = limpiar(texto);
  const goles = limpio.match(/^\D*?(\d+)\s*[-–:]\s*(\d+)/);
  if (!goles) return null;
  const penales = limpio.match(/\((\d+)\s*[-–:]\s*(\d+)\s*(?:p|pen)/i);
  return {
    golesLocal: Number(goles[1]),
    golesVisita: Number(goles[2]),
    penales: penales ? { local: Number(penales[1]), visita: Number(penales[2]) } : null,
  };
}

// "Trasandino (C, A)" -> "Trasandino"
export function sinMarcas(texto = '') {
  return limpiar(texto).replace(/\s*\((?:[A-Z]{1,2}(?:,\s*)?)+\)\s*$/, '');
}

// Primera letra en mayúscula ("chilena" -> "Chilena")
export function capitalizar(texto = '') {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
