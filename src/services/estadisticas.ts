import { COPA_CHILE_ESPN, LIGA_ESPN, SUPERCOPA_ESPN, obtenerEstadisticasLiga, obtenerPartidosLiga } from './espn';
import type { Competicion, EstadisticaJugador } from '../types/Estadistica';
import type { PartidoTorneo } from '../types/Torneo';

// Ids de las competiciones en la app (los mismos en los scripts de scraping y en el backend)
export const ID_LIGA_PRIMERA = 1;
export const ID_LIGA_ASCENSO = 2;
export const ID_LIGA_FEMENINA = 3;
export const ID_LIGA_SEGUNDA = 4;
export const ID_COPA_CHILE = 5;
export const ID_SUPERCOPA = 6;
export const ID_COPA_DE_LA_LIGA = 7;

// Estadísticas en vivo desde ESPN: solo Primera, Copa Chile y Supercopa.
// Las 7 competiciones (tablas, partidos y planteles) están en el backend
const COMPETICIONES: (Competicion & { slug: string })[] = [
  { id: ID_LIGA_PRIMERA, nombre: 'Liga de Primera', tipo: 'Liga', imagen: '/assets/liga_primera.png', slug: LIGA_ESPN },
  { id: ID_COPA_CHILE, nombre: 'Copa Chile', tipo: 'Copa', imagen: '/assets/copa_chile.png', slug: COPA_CHILE_ESPN },
  { id: ID_SUPERCOPA, nombre: 'Supercopa de Chile', tipo: 'Copa', imagen: '/assets/supercopa_chile.png', slug: SUPERCOPA_ESPN },
];

const slugDe = (competicionId: number) => COMPETICIONES.find((c) => c.id === competicionId)?.slug;

// Página de cada competición: la Primera tiene la del torneo (ESPN en vivo), las copas de ESPN
// su pestaña en estadísticas y el resto la página de competición con los datos del backend
export function rutaCompeticion(id: number): string {
  if (id === ID_LIGA_PRIMERA) return '/tournaments';
  if (id === ID_COPA_CHILE || id === ID_SUPERCOPA) return `/estadisticas?competicion=${id}`;
  return `/competiciones/${id}`;
}

export async function obtenerCompeticiones(): Promise<Competicion[]> {
  return COMPETICIONES.map(({ id, nombre, tipo, imagen }) => ({ id, nombre, tipo, imagen }));
}

export async function obtenerEstadisticasPorCompeticion(competicionId: number): Promise<EstadisticaJugador[]> {
  const slug = slugDe(competicionId);
  return slug ? obtenerEstadisticasLiga(competicionId, slug) : [];
}

// Resultados de la competición, del más reciente al más antiguo
export async function obtenerPartidosPorCompeticion(competicionId: number): Promise<PartidoTorneo[]> {
  const slug = slugDe(competicionId);
  if (!slug) return [];
  const partidos = await obtenerPartidosLiga(slug);
  return partidos.sort((a, b) => b.id - a.id);
}
