import { obtenerJson } from './api';
import type { Club } from '../types/Club';
import type { EstadisticaJugador } from '../types/Estadistica';
import type { Jugador, Posicion } from '../types/Jugador';
import type { GoleadorTorneo, PartidoTorneo, PosicionTorneo, ResultadoTorneo } from '../types/Torneo';

// Ligas y jugadores desde la API pública de ESPN (sin key).
// El navegador pide a /espn/... y el proxy de Vite lo reenvía a ESPN_API_URL (.env).
// Slugs de ESPN de cada competición (se pueden cambiar en el .env)
export const LIGA_ESPN = import.meta.env.VITE_ESPN_LIGA || 'chi.1';
export const COPA_CHILE_ESPN = import.meta.env.VITE_ESPN_COPA_CHILE || 'chi.copa_chi';
export const SUPERCOPA_ESPN = import.meta.env.VITE_ESPN_SUPERCOPA || 'chi.super_cup';

const urlSitio = (liga: string) => `/espn/site/v2/sports/soccer/${liga}`;
const urlTabla = (liga: string) => `/espn/v2/sports/soccer/${liga}/standings`;

// Clubes de ESPN que tienen ficha local en /clubs/:id (id ESPN -> id en db.json)
const CLUB_LOCAL_POR_ESPN: Record<string, number> = {
  '2688': 1, // Colo-Colo
  '4139': 2, // U. de Chile
  '885': 3, // U. Católica
};

const POSICION_POR_CODIGO: Record<string, Posicion> = {
  G: 'Arquero',
  D: 'Defensa',
  M: 'Mediocampista',
  F: 'Delantero',
};

// ESPN entrega los países en inglés; se traducen los que difieren del español
const PAISES: Record<string, string> = {
  Brazil: 'Brasil',
  Spain: 'España',
  Peru: 'Perú',
  Panama: 'Panamá',
  Haiti: 'Haití',
  Italy: 'Italia',
  France: 'Francia',
  Germany: 'Alemania',
  Netherlands: 'Países Bajos',
  'United States': 'Estados Unidos',
  Mexico: 'México',
  Japan: 'Japón',
};

// Formas de las respuestas de ESPN (solo los campos que se usan)

interface EquipoEspn {
  id: string;
  displayName: string;
  shortDisplayName: string;
  abbreviation: string;
  logos?: { href: string }[];
}

interface RespuestaEquipos {
  sports: { leagues: { teams: { team: EquipoEspn }[] }[] }[];
}

interface AtletaEspn {
  id: string;
  firstName?: string;
  lastName?: string;
  displayName: string;
  dateOfBirth?: string;
  citizenship?: string;
  jersey?: string;
  position?: { abbreviation: string };
  statistics?: { splits?: { categories?: { stats: { name: string; value: number }[] }[] } };
}

interface RespuestaPlantel {
  athletes?: AtletaEspn[];
}

interface CompetidorEspn {
  homeAway: 'home' | 'away';
  score?: { displayValue: string };
  team: { id: string; displayName: string; shortDisplayName: string };
}

interface EventoEspn {
  id: string;
  date: string;
  competitions: {
    venue?: { fullName: string };
    status: { type: { state: 'pre' | 'in' | 'post'; completed: boolean; shortDetail?: string } };
    competitors: CompetidorEspn[];
  }[];
}

interface RespuestaCalendario {
  events?: EventoEspn[];
}

interface RespuestaTabla {
  children?: {
    standings: {
      entries: {
        team: { id: string; displayName: string; abbreviation: string };
        stats: { name: string; value: number }[];
      }[];
    };
  }[];
}

// Cada URL se pide una sola vez por sesión: varias páginas usan los mismos planteles
const cache = new Map<string, Promise<unknown>>();

function pedir<T>(url: string): Promise<T> {
  let peticion = cache.get(url) as Promise<T> | undefined;
  if (!peticion) {
    peticion = obtenerJson<T>(url);
    cache.set(url, peticion);
    // Si falla, se borra para que "Reintentar" vuelva a pedirla
    peticion.catch(() => cache.delete(url));
  }
  return peticion;
}

async function obtenerEquipos(liga: string): Promise<EquipoEspn[]> {
  const respuesta = await pedir<RespuestaEquipos>(`${urlSitio(liga)}/teams`);
  return respuesta.sports[0]?.leagues[0]?.teams.map((item) => item.team) ?? [];
}

async function obtenerPlanteles(liga: string): Promise<{ equipo: EquipoEspn; atletas: AtletaEspn[] }[]> {
  const equipos = await obtenerEquipos(liga);
  return Promise.all(
    equipos.map(async (equipo) => {
      const plantel = await pedir<RespuestaPlantel>(`${urlSitio(liga)}/teams/${equipo.id}/roster`);
      return { equipo, atletas: plantel.athletes ?? [] };
    }),
  );
}

// Partidos jugados y por jugar de cada equipo, ordenados por fecha
async function obtenerCalendarios(liga: string): Promise<{ equipo: EquipoEspn; eventos: EventoEspn[] }[]> {
  const equipos = await obtenerEquipos(liga);
  return Promise.all(
    equipos.map(async (equipo) => {
      const [jugados, porJugar] = await Promise.all([
        pedir<RespuestaCalendario>(`${urlSitio(liga)}/teams/${equipo.id}/schedule`),
        pedir<RespuestaCalendario>(`${urlSitio(liga)}/teams/${equipo.id}/schedule?fixture=true`),
      ]);
      const porId = new Map(
        [...(jugados.events ?? []), ...(porJugar.events ?? [])].map((evento) => [evento.id, evento]),
      );
      const eventos = [...porId.values()].sort((a, b) => a.date.localeCompare(b.date));
      return { equipo, eventos };
    }),
  );
}

// ESPN corta algunos nombres cortos a 12 letras ("Deportes San"): en ese caso se usa el completo
function nombreCorto(equipo: { displayName: string; shortDisplayName: string }): string {
  const { displayName, shortDisplayName } = equipo;
  return displayName.startsWith(shortDisplayName) ? displayName : shortDisplayName;
}

function estadistica(atleta: AtletaEspn, nombre: string): number {
  for (const categoria of atleta.statistics?.splits?.categories ?? []) {
    const dato = categoria.stats.find((stat) => stat.name === nombre);
    if (dato) return dato.value;
  }
  return 0;
}

function goles(competidor?: CompetidorEspn): number {
  return Number(competidor?.score?.displayValue ?? 0);
}

function ultimosResultados(eventos: EventoEspn[], equipoId: string): ResultadoTorneo[] {
  return eventos
    .filter((evento) => evento.competitions[0]?.status.type.completed)
    .slice(-5)
    .map((evento) => {
      const competidores = evento.competitions[0].competitors;
      const propios = goles(competidores.find((c) => c.team.id === equipoId));
      const rival = goles(competidores.find((c) => c.team.id !== equipoId));
      return propios > rival ? 'V' : propios < rival ? 'D' : 'E';
    });
}

function estadoPartido(estado: EventoEspn['competitions'][number]['status']['type']): string {
  if (estado.completed) return estado.shortDetail?.includes('Pens') ? 'Finalizado (penales)' : 'Finalizado';
  if (estado.state === 'in') return 'En juego';
  if (estado.state === 'post') return 'Suspendido';
  return 'Programado';
}

// API pública del servicio

export async function obtenerClubesLiga(liga = LIGA_ESPN): Promise<Club[]> {
  const equipos = await obtenerEquipos(liga);
  return equipos.map((equipo) => ({
    id: Number(equipo.id),
    nombre: equipo.displayName,
    nombreCorto: nombreCorto(equipo),
    escudo: equipo.logos?.[0]?.href ?? '',
  }));
}

export async function obtenerJugadoresLiga(liga = LIGA_ESPN): Promise<Jugador[]> {
  const planteles = await obtenerPlanteles(liga);
  return planteles.flatMap(({ equipo, atletas }) =>
    atletas.flatMap((atleta): Jugador[] => {
      const posicion = POSICION_POR_CODIGO[atleta.position?.abbreviation ?? ''];
      // Sin posición suelen ser juveniles o cuerpo técnico
      if (!posicion) return [];
      const pais = atleta.citizenship ?? 'Sin dato';
      return [
        {
          id: Number(atleta.id),
          nombre: atleta.firstName ?? '',
          apellido: atleta.lastName ?? atleta.displayName,
          fechaNacimiento: atleta.dateOfBirth?.slice(0, 10) ?? '',
          nacionalidad: PAISES[pais] ?? pais,
          posicion,
          dorsal: Number(atleta.jersey) || 0,
          clubId: Number(equipo.id),
          partidos: estadistica(atleta, 'appearances'),
          goles: estadistica(atleta, 'totalGoals'),
        },
      ];
    }),
  );
}

// Estadísticas de la temporada de cada jugador que haya jugado al menos un partido.
// En las copas ESPN entrega los números de esa copa; en la Supercopa no hay datos de jugadores
export async function obtenerEstadisticasLiga(
  competicionId: number,
  liga = LIGA_ESPN,
): Promise<EstadisticaJugador[]> {
  const planteles = await obtenerPlanteles(liga);
  return planteles.flatMap(({ equipo, atletas }) =>
    atletas
      .map((atleta) => ({
        id: Number(atleta.id),
        competicionId,
        jugador: atleta.displayName,
        club: nombreCorto(equipo),
        escudo: equipo.logos?.[0]?.href,
        partidos: estadistica(atleta, 'appearances'),
        goles: estadistica(atleta, 'totalGoals'),
        asistencias: estadistica(atleta, 'goalAssists'),
        amarillas: estadistica(atleta, 'yellowCards'),
        rojas: estadistica(atleta, 'redCards'),
      }))
      .filter((fila) => fila.partidos > 0),
  );
}

export async function obtenerPosicionesLiga(liga = LIGA_ESPN): Promise<PosicionTorneo[]> {
  const [tabla, equipos, calendarios] = await Promise.all([
    pedir<RespuestaTabla>(urlTabla(liga)),
    obtenerEquipos(liga),
    obtenerCalendarios(liga),
  ]);
  const equiposPorId = new Map(equipos.map((equipo) => [equipo.id, equipo]));
  const eventosPorEquipo = new Map(calendarios.map((c) => [c.equipo.id, c.eventos]));
  const entradas = tabla.children?.[0]?.standings.entries ?? [];

  return entradas.map((entrada, indice) => {
    const dato = (nombre: string) => entrada.stats.find((stat) => stat.name === nombre)?.value ?? 0;
    const id = entrada.team.id;
    return {
      id: Number(id),
      posicion: dato('rank') || indice + 1,
      club: nombreCorto(equiposPorId.get(id) ?? { ...entrada.team, shortDisplayName: entrada.team.displayName }),
      abreviatura: entrada.team.abbreviation,
      clubId: CLUB_LOCAL_POR_ESPN[id],
      pj: dato('gamesPlayed'),
      pg: dato('wins'),
      pe: dato('ties'),
      pp: dato('losses'),
      gf: dato('pointsFor'),
      gc: dato('pointsAgainst'),
      puntos: dato('points'),
      ultimosResultados: ultimosResultados(eventosPorEquipo.get(id) ?? [], id),
    };
  });
}

// ESPN no informa la jornada: se usa el número de partido del equipo local en la temporada
export async function obtenerPartidosLiga(liga = LIGA_ESPN): Promise<PartidoTorneo[]> {
  const calendarios = await obtenerCalendarios(liga);
  const partidos = new Map<number, PartidoTorneo>();

  for (const { equipo, eventos } of calendarios) {
    eventos.forEach((evento, indice) => {
      const competicion = evento.competitions[0];
      const local = competicion?.competitors.find((c) => c.homeAway === 'home');
      const visita = competicion?.competitors.find((c) => c.homeAway === 'away');
      if (!competicion || !local || !visita) return;
      // Cada partido queda una vez. Manda el calendario del local; en las copas el local
      // puede no estar en la lista de equipos y entonces se usa el del rival
      const id = Number(evento.id);
      if (partidos.has(id) && local.team.id !== equipo.id) return;

      const tipo = competicion.status.type;
      partidos.set(id, {
        id,
        jornada: indice + 1,
        fecha: new Date(evento.date).toLocaleString('es-CL', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        }),
        estado: estadoPartido(tipo),
        local: nombreCorto(local.team),
        visita: nombreCorto(visita.team),
        marcador: tipo.state === 'pre' ? 'vs' : `${goles(local)} - ${goles(visita)}`,
        estadio: competicion.venue?.fullName ?? 'Por confirmar',
      });
    });
  }

  return [...partidos.values()];
}

// Ids de los clubes que jugaron la competición: los de la lista de equipos y sus rivales.
// En la Supercopa ESPN solo lista a los finalistas; los semifinalistas salen del calendario
export async function obtenerIdsClubesParticipantes(liga: string): Promise<number[]> {
  const calendarios = await obtenerCalendarios(liga);
  const ids = new Set<number>();
  for (const { equipo, eventos } of calendarios) {
    ids.add(Number(equipo.id));
    for (const evento of eventos) {
      for (const competidor of evento.competitions[0]?.competitors ?? []) ids.add(Number(competidor.team.id));
    }
  }
  return [...ids];
}

export async function obtenerGoleadoresLiga(liga = LIGA_ESPN, limite = 10): Promise<GoleadorTorneo[]> {
  const jugadores = await obtenerJugadoresLiga(liga);
  return jugadores
    .filter((jugador) => jugador.goles > 0)
    .sort((a, b) => b.goles - a.goles)
    .slice(0, limite)
    .map((jugador) => ({ id: jugador.id, jugadorId: jugador.id }));
}
