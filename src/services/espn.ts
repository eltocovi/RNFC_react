import { obtenerJson } from './api';
import type { Club } from '../types/Club';
import type { EstadisticaJugador } from '../types/Estadistica';
import type { Jugador, Posicion } from '../types/Jugador';
import type { GoleadorTorneo, PartidoTorneo, PosicionTorneo, ResultadoTorneo } from '../types/Torneo';

// Ligas y jugadores desde la API pública de ESPN (sin key).
// El navegador pide a /espn/... y el proxy de Vite lo reenvía a ESPN_API_URL (.env).
export const LIGA_ESPN = import.meta.env.VITE_ESPN_LIGA || 'chi.1';

const URL_SITIO = `/espn/site/v2/sports/soccer/${LIGA_ESPN}`;
const URL_TABLA = `/espn/v2/sports/soccer/${LIGA_ESPN}/standings`;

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
  team: { id: string; shortDisplayName: string };
}

interface EventoEspn {
  id: string;
  date: string;
  competitions: {
    venue?: { fullName: string };
    status: { type: { state: 'pre' | 'in' | 'post'; completed: boolean } };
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

async function obtenerEquipos(): Promise<EquipoEspn[]> {
  const respuesta = await pedir<RespuestaEquipos>(`${URL_SITIO}/teams`);
  return respuesta.sports[0]?.leagues[0]?.teams.map((item) => item.team) ?? [];
}

async function obtenerPlanteles(): Promise<{ equipo: EquipoEspn; atletas: AtletaEspn[] }[]> {
  const equipos = await obtenerEquipos();
  return Promise.all(
    equipos.map(async (equipo) => {
      const plantel = await pedir<RespuestaPlantel>(`${URL_SITIO}/teams/${equipo.id}/roster`);
      return { equipo, atletas: plantel.athletes ?? [] };
    }),
  );
}

// Partidos jugados y por jugar de cada equipo, ordenados por fecha
async function obtenerCalendarios(): Promise<{ equipo: EquipoEspn; eventos: EventoEspn[] }[]> {
  const equipos = await obtenerEquipos();
  return Promise.all(
    equipos.map(async (equipo) => {
      const [jugados, porJugar] = await Promise.all([
        pedir<RespuestaCalendario>(`${URL_SITIO}/teams/${equipo.id}/schedule`),
        pedir<RespuestaCalendario>(`${URL_SITIO}/teams/${equipo.id}/schedule?fixture=true`),
      ]);
      const porId = new Map(
        [...(jugados.events ?? []), ...(porJugar.events ?? [])].map((evento) => [evento.id, evento]),
      );
      const eventos = [...porId.values()].sort((a, b) => a.date.localeCompare(b.date));
      return { equipo, eventos };
    }),
  );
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
  if (estado.completed) return 'Finalizado';
  if (estado.state === 'in') return 'En juego';
  if (estado.state === 'post') return 'Suspendido';
  return 'Programado';
}

// API pública del servicio

export async function obtenerClubesLiga(): Promise<Club[]> {
  const equipos = await obtenerEquipos();
  return equipos.map((equipo) => ({
    id: Number(equipo.id),
    nombre: equipo.displayName,
    nombreCorto: equipo.shortDisplayName,
    escudo: equipo.logos?.[0]?.href ?? '',
  }));
}

export async function obtenerJugadoresLiga(): Promise<Jugador[]> {
  const planteles = await obtenerPlanteles();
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

// Estadísticas de la temporada de cada jugador que haya jugado al menos un partido
export async function obtenerEstadisticasLiga(competicionId: number): Promise<EstadisticaJugador[]> {
  const planteles = await obtenerPlanteles();
  return planteles.flatMap(({ equipo, atletas }) =>
    atletas
      .map((atleta) => ({
        id: Number(atleta.id),
        competicionId,
        jugador: atleta.displayName,
        club: equipo.shortDisplayName,
        partidos: estadistica(atleta, 'appearances'),
        goles: estadistica(atleta, 'totalGoals'),
        asistencias: estadistica(atleta, 'goalAssists'),
        amarillas: estadistica(atleta, 'yellowCards'),
        rojas: estadistica(atleta, 'redCards'),
      }))
      .filter((fila) => fila.partidos > 0),
  );
}

export async function obtenerPosicionesLiga(): Promise<PosicionTorneo[]> {
  const [tabla, equipos, calendarios] = await Promise.all([
    pedir<RespuestaTabla>(URL_TABLA),
    obtenerEquipos(),
    obtenerCalendarios(),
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
      club: equiposPorId.get(id)?.shortDisplayName ?? entrada.team.displayName,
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
export async function obtenerPartidosLiga(): Promise<PartidoTorneo[]> {
  const calendarios = await obtenerCalendarios();
  const partidos: PartidoTorneo[] = [];

  for (const { equipo, eventos } of calendarios) {
    eventos.forEach((evento, indice) => {
      const competicion = evento.competitions[0];
      const local = competicion?.competitors.find((c) => c.homeAway === 'home');
      const visita = competicion?.competitors.find((c) => c.homeAway === 'away');
      // Cada partido se registra una vez, desde el calendario del local
      if (!competicion || !local || !visita || local.team.id !== equipo.id) return;

      const tipo = competicion.status.type;
      partidos.push({
        id: Number(evento.id),
        jornada: indice + 1,
        fecha: new Date(evento.date).toLocaleString('es-CL', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        }),
        estado: estadoPartido(tipo),
        local: local.team.shortDisplayName,
        visita: visita.team.shortDisplayName,
        marcador: tipo.state === 'pre' ? 'vs' : `${goles(local)} - ${goles(visita)}`,
        estadio: competicion.venue?.fullName ?? 'Por confirmar',
      });
    });
  }

  return partidos;
}

export async function obtenerGoleadoresLiga(limite = 10): Promise<GoleadorTorneo[]> {
  const jugadores = await obtenerJugadoresLiga();
  return jugadores
    .filter((jugador) => jugador.goles > 0)
    .sort((a, b) => b.goles - a.goles)
    .slice(0, limite)
    .map((jugador) => ({ id: jugador.id, jugadorId: jugador.id }));
}
