import { obtenerEstadisticasLiga } from './espn';
import type { Competicion, EstadisticaJugador } from '../types/Estadistica';

// Id de la Liga de Primera, la que se muestra en la landing page
export const ID_LIGA_PRIMERA = 1;

// Competiciones con datos en ESPN. Las demás (Ascenso, Femenina, copas) no las cubre la API gratuita
const COMPETICIONES: Competicion[] = [
  { id: ID_LIGA_PRIMERA, nombre: 'Liga de Primera', tipo: 'Liga', imagen: '/assets/liga_primera.png' },
];

export async function obtenerCompeticiones(): Promise<Competicion[]> {
  return COMPETICIONES;
}

export async function obtenerEstadisticasPorCompeticion(competicionId: number): Promise<EstadisticaJugador[]> {
  if (!COMPETICIONES.some((competicion) => competicion.id === competicionId)) return [];
  return obtenerEstadisticasLiga(competicionId);
}
