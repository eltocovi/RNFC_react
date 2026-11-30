// Panel "Mis jugadores" del Gestor Deportivo: crea, edita y borra jugadores en el backend,
// con su ficha, su perfil (foto, resumen, datos personales) y su trayectoria.
// Las escrituras van con el token de la sesión (ver usuario.ts).
import { obtenerJson } from './api';
import { obtenerClubesBackend, obtenerJugadoresBackend, obtenerNacionalidadesBackend, olvidarDatosBackend } from './backend';
import { URL_BACKEND } from './configuracion';
import { SESION_VENCIDA, avisarSesionVencida, tokenSesion } from './usuario';
import type { JugadorApi, PerfilApi } from '../types/Backend';

const API = URL_BACKEND;

export interface Opcion {
  id: number;
  nombre: string;
}

// Dorsal de cada jugador del registro, para avisar si el elegido ya está ocupado en el club
export interface DorsalOcupado {
  idJugador: number;
  nombre: string;
  idClub: number;
  dorsal: number;
}

export interface OpcionesJugador {
  clubes: Opcion[];
  nacionalidades: Opcion[];
  posiciones: Opcion[];
  pies: Opcion[];
  dorsales: DorsalOcupado[];
}

// Ficha básica, con los nombres de campo del backend. fechaNac va como "dd-MM-yyyy"
export interface FichaJugador {
  pNombre: string;
  sNombre: string;
  pApellido: string;
  sApellido: string;
  fechaNac: string | null;
  idNacionalidad: number;
  idClubActual: number;
  alturaM: number | null;
  dorsal: number | null;
  pieDominante: { idPieDominante: number };
  posicionJugador: { idPosicionJugador: number };
}

export interface PasoTrayectoria {
  club: string;
  anioDesde: number | null;
  anioHasta: number | null;
  actual: boolean;
  prestamo: boolean;
}

// Lo editable del perfil (PUT /jugadores/{id}/perfil). Los textos vacíos van como null
export interface DatosPerfil {
  nombreCompleto: string | null;
  apodo: string | null;
  lugarNacimiento: string | null;
  pesoKg: number | null;
  posicionDetalle: string | null;
  debut: string | null;
  golesEnClubes: number | null;
  resumen: string | null;
  fotoUrl: string | null;
  fotoAutor: string | null;
  fotoLicencia: string | null;
  fotoUrlLicencia: string | null;
  trayectoria: PasoTrayectoria[];
}

// El backend responde 400 con { campo: mensaje } y 404 con un texto "Error: ..."
function mensajeDeError(estado: number, cuerpo: string): string {
  if (estado === 401) {
    avisarSesionVencida();
    return SESION_VENCIDA;
  }
  if (estado === 403) return 'No tienes permiso para cambiar este jugador.';
  if (estado >= 500) return 'Ha ocurrido un error interno. Por favor, intente más tarde.';
  if (estado === 400) {
    try {
      const errores = JSON.parse(cuerpo) as Record<string, string>;
      const mensajes = Object.values(errores).filter((m) => typeof m === 'string');
      if (mensajes.length > 0) return [...new Set(mensajes)].join(' ');
    } catch {
      // No era JSON: se usa el texto
    }
  }
  const texto = cuerpo.replace(/^Error:\s*/, '').trim();
  return texto && texto.length < 300 ? texto : `Error ${estado} al consultar el servidor.`;
}

// Petición con el token del backend. Devuelve el cuerpo como texto
async function pedir(ruta: string, metodo: 'GET' | 'POST' | 'PUT' | 'DELETE', cuerpo?: unknown): Promise<string> {
  const token = tokenSesion();
  if (!token) {
    avisarSesionVencida();
    throw new Error(SESION_VENCIDA);
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`${API}${ruta}`, {
      method: metodo,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new Error('No se pudo conectar al servidor. Por favor, intente más tarde.');
  }

  const texto = await respuesta.text();
  if (!respuesta.ok) throw new Error(mensajeDeError(respuesta.status, texto));
  return texto;
}

// Jugadores creados por la cuenta que inició sesión
export async function obtenerMisJugadores(): Promise<JugadorApi[]> {
  return JSON.parse(await pedir('/jugadores/mios', 'GET')) as JugadorApi[];
}

// Listas para los select del formulario (rutas públicas)
export async function obtenerOpcionesJugador(): Promise<OpcionesJugador> {
  const [clubes, nacionalidades, posiciones, pies, jugadores] = await Promise.all([
    obtenerClubesBackend(),
    obtenerNacionalidadesBackend(),
    obtenerJson<{ idPosicionJugador: number; descripcion: string }[]>(`${API}/posicion`),
    obtenerJson<{ idPieDominante: number; descripcion: string }[]>(`${API}/piedominante`),
    obtenerJugadoresBackend(),
  ]);
  const porNombre = (a: Opcion, b: Opcion) => a.nombre.localeCompare(b.nombre, 'es');
  return {
    clubes: clubes.map((c) => ({ id: c.id, nombre: c.nombre })).sort(porNombre),
    nacionalidades: nacionalidades.map((n) => ({ id: n.id_nacionalidad, nombre: n.nombre })).sort(porNombre),
    posiciones: posiciones.map((p) => ({ id: p.idPosicionJugador, nombre: p.descripcion })),
    pies: pies.map((p) => ({ id: p.idPieDominante, nombre: p.descripcion })),
    dorsales: jugadores.flatMap((j) =>
      j.dorsal ? [{ idJugador: j.idJugador, nombre: `${j.pNombre} ${j.pApellido}`, idClub: j.idClubActual, dorsal: j.dorsal }] : [],
    ),
  };
}

// Perfil actual del jugador, o null si todavía no tiene
export async function obtenerPerfilEditable(id: number): Promise<PerfilApi | null> {
  try {
    return await obtenerJson<PerfilApi>(`${API}/jugadores/${id}/perfil`);
  } catch (error) {
    if (error instanceof Error && error.message === 'El recurso solicitado no existe.') return null;
    throw error;
  }
}

// Crea (id null) o edita la ficha. Devuelve el id del jugador
export async function guardarFicha(id: number | null, ficha: FichaJugador): Promise<number> {
  try {
    if (id === null) {
      const creado = JSON.parse(await pedir('/jugadores', 'POST', ficha)) as JugadorApi;
      return creado.idJugador;
    }
    await pedir(`/jugadores/${id}`, 'PUT', ficha);
    return id;
  } finally {
    olvidarDatosBackend();
  }
}

export async function guardarPerfil(id: number, perfil: DatosPerfil): Promise<void> {
  try {
    await pedir(`/jugadores/${id}/perfil`, 'PUT', perfil);
  } finally {
    olvidarDatosBackend();
  }
}

// Borra el jugador con su perfil y trayectoria
export async function eliminarJugador(id: number): Promise<void> {
  try {
    await pedir(`/jugadores/${id}`, 'DELETE');
  } finally {
    olvidarDatosBackend();
  }
}
