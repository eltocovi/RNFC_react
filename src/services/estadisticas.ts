import { COPA_CHILE_ESPN, LIGA_ESPN, SUPERCOPA_ESPN, obtenerEstadisticasLiga, obtenerPartidosLiga } from './espn';
import type { Competicion, EstadisticaJugador } from '../types/Estadistica';
import type { PartidoTorneo } from '../types/Torneo';

// Id de la Liga de Primera, la que se muestra en la landing page
export const ID_LIGA_PRIMERA = 1;
export const ID_COPA_CHILE = 5;
export const ID_SUPERCOPA = 6;

// Competiciones con datos en ESPN (mismos ids que en db.json).
// Ascenso, Femenina, Segunda y Copa de la Liga no las cubre la API gratuita
const COMPETICIONES: (Competicion & { slug: string })[] = [
  { id: ID_LIGA_PRIMERA, nombre: 'Liga de Primera', tipo: 'Liga', imagen: '/assets/liga_primera.png', slug: LIGA_ESPN },
  { id: ID_COPA_CHILE, nombre: 'Copa Chile', tipo: 'Copa', imagen: '/assets/copa_chile.png', slug: COPA_CHILE_ESPN },
  { id: ID_SUPERCOPA, nombre: 'Supercopa de Chile', tipo: 'Copa', imagen: '/assets/supercopa_chile.png', slug: SUPERCOPA_ESPN },
];

const slugDe = (competicionId: number) => COMPETICIONES.find((c) => c.id === competicionId)?.slug;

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
