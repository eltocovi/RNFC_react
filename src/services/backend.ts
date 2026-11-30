import { obtenerJson } from './api';
import { URL_BACKEND } from './configuracion';
import type {
  ClasificacionApi,
  ClubApi,
  CompeticionApi,
  EntrenadorApi,
  EstadisticaApi,
  JugadorApi,
  NacionalidadApi,
  PalmaresApi,
  PartidoApi,
  PerfilApi,
} from '../types/Backend';
import type { Club } from '../types/Club';
import type { TipoCompeticion } from '../types/Estadistica';
import type { Jugador, PieDominante, Posicion } from '../types/Jugador';
import { POSICIONES } from '../types/Jugador';
import { normalizar } from '../utils/jugadores';

// Backend (RNFC_Backend_Monolito), ver configuracion.ts
const API = URL_BACKEND;

// Ids que usa la app para cada competición (los del backend son autoincrementales)
const ID_APP_POR_NOMBRE: Record<string, number> = {
  'liga de primera': 1,
  'liga de ascenso': 2,
  'liga femenina': 3,
  'liga de segunda': 4,
  'copa chile': 5,
  'supercopa de chile': 6,
  'copa de la liga': 7,
};

const IMAGEN_COMPETICION: Record<number, string> = {
  1: '/assets/liga_primera.png',
  2: '/assets/liga_ascenso.png',
  3: '/assets/liga_femenina.png',
  4: '/assets/liga_segunda.png',
  5: '/assets/copa_chile.png',
  6: '/assets/supercopa_chile.png',
  7: '/assets/copaliga_chile.png',
};

// Cada recurso se pide una vez por sesión; si falla se vuelve a pedir en el próximo intento
const reinicios = new Set<() => void>();
function cacheada<T>(cargar: () => Promise<T>): () => Promise<T> {
  let promesa: Promise<T> | undefined;
  reinicios.add(() => {
    promesa = undefined;
  });
  return () => {
    promesa ??= cargar().catch((error: unknown) => {
      promesa = undefined;
      throw error;
    });
    return promesa;
  };
}

const pedirJugadores = cacheada(() => obtenerJson<JugadorApi[]>(`${API}/jugadores`));
const pedirClubes = cacheada(() => obtenerJson<ClubApi[]>(`${API}/clubs`));
const pedirEntrenadores = cacheada(() => obtenerJson<EntrenadorApi[]>(`${API}/entrenadores`));
const pedirNacionalidades = cacheada(() => obtenerJson<NacionalidadApi[]>(`${API}/nacionalidades`));
const pedirCompeticiones = cacheada(() => obtenerJson<CompeticionApi[]>(`${API}/competiciones`));
const pedirTablas = cacheada(() => obtenerJson<ClasificacionApi[]>(`${API}/clasificacionliga`));
const pedirPartidos = cacheada(() => obtenerJson<PartidoApi[]>(`${API}/partidos`));
const pedirEstadisticas = cacheada(() => obtenerJson<EstadisticaApi[]>(`${API}/estadisticas-jugador`));
const pedirPalmares = cacheada(() => obtenerJson<PalmaresApi[]>(`${API}/palmares`));

export const obtenerNacionalidadesBackend = pedirNacionalidades;
export const obtenerJugadoresBackend = pedirJugadores;

// Después de crear, editar o borrar un jugador: lo siguiente que se consulte se vuelve a pedir al backend
export function olvidarDatosBackend(): void {
  reinicios.forEach((reiniciar) => reiniciar());
}

// "20-10-1993" -> "1993-10-20"
export function fechaIsoBackend(fecha: string | null | undefined): string | null {
  const partes = fecha?.match(/^(\d{2})-(\d{2})-(\d{4})/);
  return partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : null;
}

// ---------- competiciones ----------

export interface CompeticionBackend {
  id: number; // id de la app (1 a 7)
  idBackend: number;
  nombre: string;
  tipo: TipoCompeticion;
  temporada: number;
  imagen: string;
}

export const obtenerCompeticionesBackend = cacheada(async (): Promise<CompeticionBackend[]> => {
  const competiciones = await pedirCompeticiones();
  return competiciones
    .map((c) => {
      const id = ID_APP_POR_NOMBRE[normalizar(c.nombreCompeticion)] ?? 100 + c.idCompeticion;
      return {
        id,
        idBackend: c.idCompeticion,
        nombre: c.nombreCompeticion,
        tipo: (c.tipoCompeticion?.nombreTipoCompeticion === 'Copa' ? 'Copa' : 'Liga') as TipoCompeticion,
        temporada: c.annoTemporada,
        imagen: IMAGEN_COMPETICION[id] ?? '/assets/escudo_rnfc.png',
      };
    })
    .sort((a, b) => a.id - b.id);
});

// ---------- jugadores y clubes ----------

const PIE_POR_DESCRIPCION: Record<string, PieDominante> = {
  derecho: 'Diestro',
  izquierdo: 'Zurdo',
  ambidiestro: 'Ambidiestro',
};

// Escudos guardados en public/escudos (el backend no tiene escudos), por codigo de club
const ESCUDO_POR_CODIGO: Record<string, string> = {
  'club-social-y-deportivo-colo-colo': '/escudos/colo-colo.webp',
  'club-universidad-de-chile': '/escudos/universidad-de-chile.png',
  'club-deportivo-universidad-catolica-futbol': '/escudos/universidad-catolica.png',
  'club-de-deportes-cobreloa': '/escudos/cobreloa.png',
};

function aClub(club: ClubApi, entrenadores: Map<number, string>): Club {
  return {
    id: club.id_club,
    nombre: club.nombre,
    nombreCorto: club.nombre,
    escudo: ESCUDO_POR_CODIGO[club.codigo ?? ''] ?? '',
    estadio: club.nombre_estadio || undefined,
    entrenador: entrenadores.get(club.id_entrenador),
  };
}

// Competiciones (ids de la app) en que juega cada club: sale de las tablas y los partidos
async function competicionesPorClub(): Promise<Map<number, number[]>> {
  const [competiciones, tablas, partidos] = await Promise.all([
    obtenerCompeticionesBackend(),
    pedirTablas(),
    pedirPartidos(),
  ]);
  const idApp = new Map(competiciones.map((c) => [c.idBackend, c.id]));
  const porClub = new Map<number, Set<number>>();
  const agregar = (idClub: number, idCompeticion: number) => {
    const id = idApp.get(idCompeticion);
    if (id === undefined) return;
    if (!porClub.has(idClub)) porClub.set(idClub, new Set());
    porClub.get(idClub)?.add(id);
  };
  tablas.forEach((fila) => agregar(fila.idClub, fila.idCompeticion));
  partidos.forEach((partido) => {
    agregar(partido.idClubLocal, partido.idCompeticion);
    agregar(partido.idClubVisitante, partido.idCompeticion);
  });
  return new Map([...porClub].map(([idClub, ids]) => [idClub, [...ids].sort((a, b) => a - b)]));
}

// Solo los clubes (más liviano que el catálogo completo)
export const obtenerClubesBackend = cacheada(async (): Promise<Club[]> => {
  const [clubes, entrenadores] = await Promise.all([pedirClubes(), pedirEntrenadores()]);
  const nombreEntrenador = new Map(entrenadores.map((e) => [e.idEntrenador, `${e.pnombre} ${e.papellido}`.trim()]));
  return clubes.map((club) => aClub(club, nombreEntrenador));
});

// Club masculino del backend que corresponde a un nombre de otra fuente ("U de Chile" -> "Universidad de Chile").
// Gana el que comparte más palabras distintivas; si hay empate o se parecen poco, no hay club
const PALABRAS_GENERICAS = new Set(['de', 'del', 'la', 'club', 'deportes', 'deportivo', 'cd', 'cf', 'social', 'y', 'sad', 'fc']);
function palabras(nombre: string): Set<string> {
  return new Set(
    normalizar(nombre.replaceAll('-', ' '))
      .split(' ')
      .map((p) => (p === 'u' ? 'universidad' : p))
      .filter((p) => p && !PALABRAS_GENERICAS.has(p)),
  );
}

export function idClubPorNombre(clubes: Club[], nombre: string): number | undefined {
  const buscadas = palabras(nombre);
  let mejor: { id: number; parecido: number } | undefined;
  let empate = false;
  for (const club of clubes) {
    if (normalizar(club.nombre).includes('femenin')) continue;
    const propias = palabras(club.nombre);
    const comunes = [...buscadas].filter((p) => propias.has(p)).length;
    const parecido = comunes / new Set([...buscadas, ...propias]).size;
    if (!mejor || parecido > mejor.parecido) {
      mejor = { id: club.id, parecido };
      empate = false;
    } else if (parecido === mejor.parecido) {
      empate = true;
    }
  }
  return mejor && mejor.parecido >= 0.5 && !empate ? mejor.id : undefined;
}

// Jugador del registro que corresponde a un nombre de otra fuente (ej. un líder del ranking de ESPN).
// Su nombre completo debe tener todas las palabras buscadas; si hay más de uno, desempata el club.
// Si no hay ninguno (ESPN a veces escribe mal el nombre de pila: "Augosto Aguirre"), basta el
// apellido dentro del club. Si no queda uno solo, no hay jugador
const palabrasNombre = (texto: string): string[] => normalizar(texto).split(/[\s-]+/).filter(Boolean);
export async function buscarIdJugador(nombre: string, club?: string): Promise<number | undefined> {
  const buscadas = palabrasNombre(nombre);
  if (buscadas.length === 0) return undefined;
  const [jugadores, clubes] = await Promise.all([pedirJugadores(), obtenerClubesBackend()]);
  const idClub = club ? idClubPorNombre(clubes, club) : undefined;
  let candidatos = jugadores.filter((j) => {
    const propias = new Set(palabrasNombre([j.pNombre, j.sNombre, j.pApellido, j.sApellido].filter(Boolean).join(' ')));
    return buscadas.every((palabra) => propias.has(palabra));
  });
  if (candidatos.length > 1 && idClub !== undefined) {
    candidatos = candidatos.filter((j) => j.idClubActual === idClub);
  }
  if (candidatos.length === 0 && idClub !== undefined && buscadas.length > 1) {
    const apellido = buscadas[buscadas.length - 1];
    candidatos = jugadores.filter(
      (j) => j.idClubActual === idClub && palabrasNombre(`${j.pApellido} ${j.sApellido ?? ''}`).includes(apellido),
    );
  }
  return candidatos.length === 1 ? candidatos[0].idJugador : undefined;
}

export interface Catalogo {
  jugadores: Jugador[];
  clubes: Club[];
}

// Todos los jugadores y clubes del backend, en los tipos que usa la app
export const obtenerCatalogo = cacheada(async (): Promise<Catalogo> => {
  const [jugadores, clubes, entrenadores, nacionalidades, estadisticas, competiciones] = await Promise.all([
    pedirJugadores(),
    pedirClubes(),
    pedirEntrenadores(),
    pedirNacionalidades(),
    pedirEstadisticas(),
    competicionesPorClub(),
  ]);
  const paisPorNacionalidad = new Map(nacionalidades.map((n) => [n.id_nacionalidad, n.pais?.nombre ?? n.nombre]));
  const nombreEntrenador = new Map(entrenadores.map((e) => [e.idEntrenador, `${e.pnombre} ${e.papellido}`.trim()]));

  // Goles y partidos conocidos de cada jugador (suma de sus competiciones)
  const numeros = new Map<number, { goles: number | null; partidos: number | null }>();
  for (const estadistica of estadisticas) {
    const actual = numeros.get(estadistica.idJugador) ?? { goles: null, partidos: null };
    if (estadistica.goles != null) actual.goles = (actual.goles ?? 0) + estadistica.goles;
    if (estadistica.partidosJugados != null) actual.partidos = (actual.partidos ?? 0) + estadistica.partidosJugados;
    numeros.set(estadistica.idJugador, actual);
  }

  return {
    clubes: clubes.map((club) => aClub(club, nombreEntrenador)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    jugadores: jugadores.flatMap((j): Jugador[] => {
      const posicion = j.posicionJugador?.descripcion as Posicion | undefined;
      if (!posicion || !POSICIONES.includes(posicion)) return [];
      return [
        {
          id: j.idJugador,
          nombre: j.pNombre,
          apellido: j.pApellido,
          fechaNacimiento: fechaIsoBackend(j.fechaNac) ?? '',
          nacionalidad: paisPorNacionalidad.get(j.idNacionalidad) ?? 'Sin dato',
          posicion,
          pieDominante: PIE_POR_DESCRIPCION[normalizar(j.pieDominante?.descripcion ?? '')],
          dorsal: j.dorsal ?? 0,
          clubId: j.idClubActual,
          partidos: numeros.get(j.idJugador)?.partidos ?? null,
          goles: numeros.get(j.idJugador)?.goles ?? null,
          competiciones: competiciones.get(j.idClubActual) ?? [],
        },
      ];
    }),
  };
});

// ---------- página de una competición ----------

export interface FilaTabla {
  posicion: number;
  club: string;
  clubId: number;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  gf: number;
  gc: number;
  dif: number;
  puntos: number;
}

export interface PartidoCompeticion {
  id: number;
  fase: string;
  jornada: number | null;
  fecha: string | null; // "AAAA-MM-DD"
  local: string;
  visita: string;
  golesLocal: number;
  golesVisita: number;
  penales: string | null; // "5-4"
  estadio: string | null;
}

export interface GoleadorCompeticion {
  posicion: number;
  jugadorId: number;
  jugador: string;
  club: string;
  goles: number;
  partidos: number | null;
}

export interface DatosCompeticion {
  competicion: CompeticionBackend;
  campeon: string | null;
  tablas: { grupo: string | null; filas: FilaTabla[] }[];
  partidos: PartidoCompeticion[];
  goleadores: GoleadorCompeticion[];
  clubes: { id: number; nombre: string; estadio: string | null; entrenador: string | null }[];
}

export async function obtenerDatosCompeticion(idApp: number): Promise<DatosCompeticion | null> {
  const competicion = (await obtenerCompeticionesBackend()).find((c) => c.id === idApp);
  if (!competicion) return null;

  const [clubes, entrenadores, tablas, partidos, estadisticas, palmares, catalogo] = await Promise.all([
    pedirClubes(),
    pedirEntrenadores(),
    pedirTablas(),
    pedirPartidos(),
    pedirEstadisticas(),
    pedirPalmares(),
    obtenerCatalogo(),
  ]);
  const clubPorId = new Map(clubes.map((c) => [c.id_club, c]));
  const nombreClub = (id: number) => clubPorId.get(id)?.nombre ?? 'Club sin nombre';
  const entrenadorPorId = new Map(entrenadores.map((e) => [e.idEntrenador, `${e.pnombre} ${e.papellido}`.trim()]));
  const jugadorPorId = new Map(catalogo.jugadores.map((j) => [j.id, j]));

  // Tablas (una por grupo), ordenadas por puntos y diferencia de gol
  const filas = tablas.filter((f) => f.idCompeticion === competicion.idBackend);
  const grupos = [...new Set(filas.map((f) => f.grupo))];
  const tablasCompeticion = grupos.map((grupo) => {
    const ordenadas = filas
      .filter((f) => f.grupo === grupo)
      .sort((a, b) => b.puntos - a.puntos || b.diferenciaGoles - a.diferenciaGoles || b.golesAFavor - a.golesAFavor);
    return {
      grupo,
      filas: ordenadas.map((f, i) => ({
        posicion: i + 1,
        club: nombreClub(f.idClub),
        clubId: f.idClub,
        pj: f.partidosJugados,
        pg: f.partidosGanados,
        pe: f.partidosEmpatados,
        pp: f.partidosPerdidos,
        gf: f.golesAFavor,
        gc: f.golesEnContra,
        dif: f.diferenciaGoles,
        puntos: f.puntos,
      })),
    };
  });

  const partidosCompeticion = partidos
    .filter((p) => p.idCompeticion === competicion.idBackend)
    .map((p) => ({
      id: p.idPartido,
      fase: p.fase ?? 'Partidos',
      jornada: p.jornada,
      fecha: fechaIsoBackend(p.fechaPartido),
      local: nombreClub(p.idClubLocal),
      visita: nombreClub(p.idClubVisitante),
      golesLocal: p.golesLocal,
      golesVisita: p.golesVisitante,
      penales: p.penalesLocal != null && p.penalesVisitante != null ? `${p.penalesLocal}-${p.penalesVisitante}` : null,
      estadio: p.estadio,
    }))
    .sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.id - b.id);

  const goles = estadisticas
    .filter((e) => e.idCompeticion === competicion.idBackend && e.goles != null && jugadorPorId.has(e.idJugador))
    .sort((a, b) => (b.goles ?? 0) - (a.goles ?? 0));
  const goleadores = goles.map((e) => {
    const jugador = jugadorPorId.get(e.idJugador);
    return {
      posicion: goles.findIndex((otra) => otra.goles === e.goles) + 1,
      jugadorId: e.idJugador,
      jugador: jugador ? `${jugador.nombre} ${jugador.apellido}` : 'Jugador',
      club: jugador ? nombreClub(jugador.clubId) : '',
      goles: e.goles ?? 0,
      partidos: e.partidosJugados,
    };
  });

  // Clubes que jugaron la competición (de la tabla y los partidos)
  const idsClubes = new Set([
    ...filas.map((f) => f.idClub),
    ...partidos.filter((p) => p.idCompeticion === competicion.idBackend).flatMap((p) => [p.idClubLocal, p.idClubVisitante]),
  ]);
  const titulo = palmares.find(
    (p) => normalizar(p.nombre_titulo) === normalizar(competicion.nombre) && p.anno.startsWith(String(competicion.temporada)),
  );

  return {
    competicion,
    campeon: titulo?.club.nombre ?? null,
    tablas: tablasCompeticion,
    partidos: partidosCompeticion,
    goleadores,
    clubes: [...idsClubes]
      .map((id) => clubPorId.get(id))
      .filter((c): c is ClubApi => Boolean(c))
      .map((c) => ({
        id: c.id_club,
        nombre: c.nombre,
        estadio: c.nombre_estadio || null,
        entrenador: entrenadorPorId.get(c.id_entrenador) ?? null,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
}

// ---------- perfil de un jugador ----------

export interface PerfilCompleto {
  jugador: Jugador;
  club: Club | null;
  segundoNombre: string;
  segundoApellido: string;
  altura: number | null;
  competiciones: CompeticionBackend[];
  goles: { competicion: string; goles: number; partidos: number | null }[];
  perfil: PerfilApi['perfil'] | null;
  trayectoria: PerfilApi['trayectoria'];
}

export async function obtenerPerfilJugador(id: number): Promise<PerfilCompleto> {
  const [catalogo, competiciones, estadisticas, jugadoresApi] = await Promise.all([
    obtenerCatalogo(),
    obtenerCompeticionesBackend(),
    pedirEstadisticas(),
    pedirJugadores(),
  ]);
  const jugador = catalogo.jugadores.find((j) => j.id === id);
  const original = jugadoresApi.find((j) => j.idJugador === id);
  if (!jugador || !original) throw new Error('El recurso solicitado no existe.');

  // Hay jugadores sin perfil (los creados a mano): el 404 no es un error
  let perfil: PerfilApi | null = null;
  try {
    perfil = await obtenerJson<PerfilApi>(`${API}/jugadores/${id}/perfil`);
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'El recurso solicitado no existe.') throw error;
  }

  const nombreCompeticion = new Map(competiciones.map((c) => [c.idBackend, c.nombre]));
  return {
    jugador,
    club: catalogo.clubes.find((c) => c.id === jugador.clubId) ?? null,
    segundoNombre: original.sNombre ?? '',
    segundoApellido: original.sApellido ?? '',
    altura: original.alturaM,
    competiciones: competiciones.filter((c) => jugador.competiciones?.includes(c.id)),
    goles: estadisticas
      .filter((e) => e.idJugador === id && e.goles != null)
      .map((e) => ({
        competicion: nombreCompeticion.get(e.idCompeticion ?? -1) ?? 'Competición',
        goles: e.goles ?? 0,
        partidos: e.partidosJugados,
      })),
    perfil: perfil?.perfil ?? null,
    trayectoria: perfil?.trayectoria ?? [],
  };
}
