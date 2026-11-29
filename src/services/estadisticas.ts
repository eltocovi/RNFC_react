import {
  COPA_CHILE_ESPN,
  LIGA_ESPN,
  SUPERCOPA_ESPN,
  obtenerClubesLiga,
  obtenerEstadisticasLiga,
  obtenerIdsClubesParticipantes,
  obtenerJugadoresLiga,
  obtenerPartidosLiga,
} from './espn';
import type { Club } from '../types/Club';
import type { Competicion, EstadisticaJugador } from '../types/Estadistica';
import type { Jugador } from '../types/Jugador';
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

// Jugadores de todas las competiciones, cada uno con los ids de las competiciones en que aparece.
// Partidos y goles suman todas las competiciones. Si una competición no entrega planteles
// (Supercopa), se le asignan los jugadores de los clubes que la jugaron
export async function obtenerJugadoresCompeticiones(): Promise<Jugador[]> {
  const planteles = await Promise.all(
    COMPETICIONES.map(async ({ id, slug }) => ({ id, slug, jugadores: await obtenerJugadoresLiga(slug) })),
  );

  const jugadores = new Map<number, Jugador>();
  for (const { id, jugadores: lista } of planteles) {
    for (const jugador of lista) {
      const existente = jugadores.get(jugador.id);
      if (existente) {
        existente.competiciones?.push(id);
        existente.partidos += jugador.partidos;
        existente.goles += jugador.goles;
      } else {
        jugadores.set(jugador.id, { ...jugador, competiciones: [id] });
      }
    }
  }

  for (const { id, slug, jugadores: lista } of planteles) {
    if (lista.length > 0) continue;
    const clubes = new Set(await obtenerIdsClubesParticipantes(slug));
    for (const jugador of jugadores.values()) {
      if (clubes.has(jugador.clubId)) jugador.competiciones?.push(id);
    }
  }

  return [...jugadores.values()];
}

// Clubes de todas las competiciones, sin repetir y ordenados por nombre
export async function obtenerClubesCompeticiones(): Promise<Club[]> {
  const listas = await Promise.all(COMPETICIONES.map(({ slug }) => obtenerClubesLiga(slug)));
  const clubes = new Map(listas.flat().map((club) => [club.id, club]));
  return [...clubes.values()].sort((a, b) => a.nombreCorto.localeCompare(b.nombreCorto, 'es'));
}

// Resultados de la competición, del más reciente al más antiguo
export async function obtenerPartidosPorCompeticion(competicionId: number): Promise<PartidoTorneo[]> {
  const slug = slugDe(competicionId);
  if (!slug) return [];
  const partidos = await obtenerPartidosLiga(slug);
  return partidos.sort((a, b) => b.id - a.id);
}
