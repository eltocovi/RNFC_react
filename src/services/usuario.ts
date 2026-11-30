// Cuentas y sesión, contra el backend (RNFC_Backend_Monolito, /api/usuarios).
// El token lo firma el backend (JWT con el correo y el rol); acá solo se lee su vencimiento.
// Cada petición protegida lo envía y el backend lo valida.
import { URL_BACKEND } from './configuracion';
import { ID_ROL } from '../types/Usuarios';
import type { RolUsuario, Usuario } from '../types/Usuarios';

// Tipos

export type UsuarioPublico = Usuario;

export interface SesionUsuario {
  id_usuario: number;
  id_tipo_usuario: number;
  correo: string;
  nombre: string;
  rol: RolUsuario;
  exp: number;
}

interface CredencialesLogin {
  correo: string;
  pass: string;
}

interface NuevoUsuario {
  pnombre: string;
  snombre?: string;
  papellido: string;
  sapellido?: string;
  correo: string;
  pass: string;
  id_tipo_usuario?: number;
}

type ActualizacionUsuario = Partial<NuevoUsuario>;

interface RespuestaAutenticacion {
  token: string;
  sesion: SesionUsuario;
  usuario: UsuarioPublico;
}

// Forma del backend
interface TipoUsuarioApi {
  idTipoUsuario: number;
  nombre: string;
}

interface UsuarioApi {
  idUsuario: number;
  idTipoUsuario: TipoUsuarioApi | null;
  primerNombre: string;
  segundoNombre: string | null;
  primerApellido: string;
  segundoApellido: string | null;
  email: string;
  fechaCreacion: string | null;
}

// Configuración

const API_URL = `${URL_BACKEND}/usuarios`;
const URL_TIPOS = `${URL_BACKEND}/usuariotipo`;
const TOKEN_KEY = 'rnfc_token';
const SESION_KEY = 'rnfc_sesion';
const CORREO_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIN_CONEXION = 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.';

export const SESION_VENCIDA = 'Tu sesión venció. Vuelve a iniciar sesión.';
// LayoutAplicacion lo escucha para cerrar la sesión en pantalla
export const EVENTO_SESION_VENCIDA = 'rnfc:sesion-vencida';

const ROL_POR_ID: Record<number, RolUsuario> = {
  [ID_ROL.UsuarioComun]: 'UsuarioComun',
  [ID_ROL.GestorDeportivo]: 'GestorDeportivo',
  [ID_ROL.Admin]: 'Admin',
};

// Helpers

const normalizarCorreo = (correo: string): string => correo.trim().toLowerCase();
const normalizarTexto = (texto?: string | null): string => (texto ?? '').trim();

function validarCorreo(correo: string): void {
  if (!CORREO_REGEX.test(correo)) throw new Error('Ingresa un correo electrónico válido.');
}

function validarPass(pass: string): void {
  if (pass.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
}

export function nombreCompleto(
  usuario: Pick<Usuario, 'pnombre' | 'snombre' | 'papellido' | 'sapellido'>,
): string {
  return [usuario.pnombre, usuario.snombre, usuario.papellido, usuario.sapellido]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function rolDeUsuario(usuario: Pick<Usuario, 'id_tipo_usuario'>): RolUsuario {
  return ROL_POR_ID[usuario.id_tipo_usuario] ?? 'UsuarioComun';
}

// Mismo criterio que el backend (JwtService) para pasar del tipo de usuario al rol
function rolDeTipo(nombre: string | undefined): RolUsuario {
  const tipo = (nombre ?? '').toLowerCase();
  if (tipo.includes('admin')) return 'Admin';
  if (tipo.includes('gestor')) return 'GestorDeportivo';
  return 'UsuarioComun';
}

function aUsuario(api: UsuarioApi): UsuarioPublico {
  return {
    id: api.idUsuario,
    id_tipo_usuario: ID_ROL[rolDeTipo(api.idTipoUsuario?.nombre)],
    correo: api.email,
    fecha_creacion: api.fechaCreacion ?? '',
    pnombre: api.primerNombre,
    snombre: api.segundoNombre ?? '',
    papellido: api.primerApellido,
    sapellido: api.segundoApellido ?? '',
  };
}

// Token

function leerPayload(token: string): { sub?: string; exp?: number } | null {
  try {
    const cuerpo = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(cuerpo), (letra) => letra.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as { sub?: string; exp?: number };
  } catch {
    return null;
  }
}

function guardarSesion(token: string, usuario: UsuarioPublico): SesionUsuario {
  const sesion: SesionUsuario = {
    id_usuario: usuario.id,
    id_tipo_usuario: usuario.id_tipo_usuario,
    correo: usuario.correo,
    nombre: nombreCompleto(usuario),
    rol: rolDeUsuario(usuario),
    exp: leerPayload(token)?.exp ?? 0,
  };
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(SESION_KEY, JSON.stringify(sesion));
  return sesion;
}

// Sesión guardada si el token sigue vigente y es de esa misma cuenta
function sesionGuardada(): { token: string; sesion: SesionUsuario } | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const texto = localStorage.getItem(SESION_KEY);
  if (!token || !texto) return null;
  try {
    const sesion = JSON.parse(texto) as SesionUsuario;
    const payload = leerPayload(token);
    if (!payload?.exp || payload.exp * 1000 <= Date.now()) return null;
    if (payload.sub?.toLowerCase() !== sesion.correo || !ROL_POR_ID[sesion.id_tipo_usuario]) return null;
    return { token, sesion: { ...sesion, exp: payload.exp } };
  } catch {
    return null;
  }
}

// Token vigente para las peticiones protegidas, o null si no hay sesión
export function tokenSesion(): string | null {
  return sesionGuardada()?.token ?? null;
}

// Cuando el backend rechaza el token (venció o ya no es válido): se cierra la sesión en todas partes
export function avisarSesionVencida(): void {
  cerrarSesion();
  window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA));
}

// API

function mensajeDeError(estado: number, cuerpo: string): string {
  if (estado === 403) return 'No tienes permiso para realizar esta acción.';
  if (estado >= 500) return 'No se pudo completar la operación. Inténtalo nuevamente.';
  if (estado === 400) {
    try {
      const errores = Object.values(JSON.parse(cuerpo) as Record<string, unknown>).filter(
        (mensaje): mensaje is string => typeof mensaje === 'string',
      );
      if (errores.length > 0) return errores.join(' ');
    } catch {
      // No era JSON: se usa el texto
    }
  }
  if (estado === 404) return 'Usuario no encontrado.';
  const texto = cuerpo.replace(/^Error:\s*/, '').trim();
  return texto && texto.length < 300 ? texto : 'No se pudo completar la operación. Inténtalo nuevamente.';
}

async function solicitar<T>(
  ruta: string,
  { metodo = 'GET', cuerpo, conSesion = true }: { metodo?: string; cuerpo?: unknown; conSesion?: boolean } = {},
): Promise<T> {
  const token = tokenSesion();
  if (conSesion && !token) {
    avisarSesionVencida();
    throw new Error(SESION_VENCIDA);
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: {
        Accept: 'application/json',
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(conSesion && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new Error(SIN_CONEXION);
  }

  const texto = await respuesta.text();
  if (respuesta.status === 401 && conSesion) {
    avisarSesionVencida();
    throw new Error(SESION_VENCIDA);
  }
  if (!respuesta.ok) throw new Error(mensajeDeError(respuesta.status, texto));
  if (!texto) return undefined as T;
  try {
    return JSON.parse(texto) as T;
  } catch {
    // Algunas rutas responden solo un texto de confirmación
    return texto as T;
  }
}

// Id del tipo de usuario del backend que corresponde a un rol de la app (los ids no coinciden)
async function idTipoBackend(idRol: number): Promise<number> {
  const rol = ROL_POR_ID[idRol];
  if (!rol) throw new Error('El rol seleccionado no es válido.');
  let tipos: TipoUsuarioApi[] = [];
  try {
    const respuesta = await fetch(URL_TIPOS, { headers: { Accept: 'application/json' } });
    if (respuesta.ok) tipos = (await respuesta.json()) as TipoUsuarioApi[];
  } catch {
    throw new Error(SIN_CONEXION);
  }
  const tipo = tipos.find((t) => rolDeTipo(t.nombre) === rol);
  if (!tipo) throw new Error('El rol seleccionado no existe en el servidor.');
  return tipo.idTipoUsuario;
}

// Autenticación y sesión

export async function iniciarSesion(credenciales: CredencialesLogin): Promise<RespuestaAutenticacion> {
  const correo = normalizarCorreo(credenciales.correo);
  const pass = credenciales.pass.trim();

  if (!correo || !pass) {
    throw new Error('Ingresa tu correo y contraseña.');
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: correo, password: pass }),
    });
  } catch {
    throw new Error(SIN_CONEXION);
  }
  if (respuesta.status === 401) throw new Error('Correo o contraseña incorrectos.');
  if (!respuesta.ok) throw new Error(mensajeDeError(respuesta.status, await respuesta.text()));

  const { token, usuario: usuarioApi } = (await respuesta.json()) as { token: string; usuario: UsuarioApi };
  const usuario = aUsuario(usuarioApi);
  const sesion = guardarSesion(token, usuario);
  return { token, sesion, usuario };
}

export async function obtenerSesion(): Promise<SesionUsuario | null> {
  const guardada = sesionGuardada();
  if (!guardada) {
    cerrarSesion();
    return null;
  }
  return guardada.sesion;
}

export function cerrarSesion(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESION_KEY);
  localStorage.removeItem('rnfc_token_backend'); // de la versión anterior, con dos logins
}

// GET - Todos los usuarios (solo administrador)
export async function obtenerUsuarios(): Promise<UsuarioPublico[]> {
  const sesion = await obtenerSesion();
  if (!sesion) throw new Error('Debes iniciar sesión para consultar usuarios.');
  if (sesion.rol !== 'Admin') throw new Error('Solo un administrador puede consultar todos los usuarios.');

  const usuarios = await solicitar<UsuarioApi[]>('');
  return usuarios.map(aUsuario);
}

// GET - Usuario por ID: la cuenta propia (/me) o, para el administrador, cualquiera
export async function obtenerUsuario(id: number): Promise<UsuarioPublico> {
  const sesion = await obtenerSesion();
  if (!sesion) throw new Error('Debes iniciar sesión para consultar un usuario.');
  if (sesion.id_usuario === id) return aUsuario(await solicitar<UsuarioApi>('/me'));
  if (sesion.rol !== 'Admin') throw new Error('No tienes permiso para consultar este usuario.');
  return aUsuario(await solicitar<UsuarioApi>(`/${id}`));
}

// POST - Crear usuario. Sin sesión de administrador, el backend lo deja como usuario común
export async function crearUsuario(datos: NuevoUsuario): Promise<UsuarioPublico> {
  const correo = normalizarCorreo(datos.correo);
  const pass = datos.pass.trim();
  const pnombre = normalizarTexto(datos.pnombre);
  const papellido = normalizarTexto(datos.papellido);

  validarCorreo(correo);
  validarPass(pass);
  if (!pnombre || !papellido) {
    throw new Error('El nombre y el apellido son obligatorios.');
  }

  const sesion = await obtenerSesion();
  const esAdmin = sesion?.rol === 'Admin';
  const idTipo = esAdmin ? await idTipoBackend(datos.id_tipo_usuario ?? ID_ROL.UsuarioComun) : null;

  const creado = await solicitar<UsuarioApi>('', {
    metodo: 'POST',
    conSesion: esAdmin,
    cuerpo: {
      primerNombre: pnombre,
      segundoNombre: normalizarTexto(datos.snombre),
      primerApellido: papellido,
      segundoApellido: normalizarTexto(datos.sapellido),
      email: correo,
      password: pass,
      ...(idTipo !== null ? { idTipoUsuario: { idTipoUsuario: idTipo } } : {}),
    },
  });
  return aUsuario(creado);
}

// DELETE - Eliminar usuario (solo administrador, no la propia cuenta)
export async function borrarUsuario(id: number): Promise<void> {
  const sesion = await obtenerSesion();
  if (!sesion) throw new Error('Debes iniciar sesión para eliminar un usuario.');
  if (sesion.rol !== 'Admin' || sesion.id_usuario === id) {
    throw new Error('Solo un administrador puede eliminar otros usuarios.');
  }
  await solicitar<void>(`/${id}`, { metodo: 'DELETE' });
}

// PUT - Editar usuario. El backend pide la cuenta completa: se parte de los datos actuales
export async function editarUsuario(id: number, cambios: ActualizacionUsuario): Promise<UsuarioPublico> {
  const sesion = await obtenerSesion();
  if (!sesion) throw new Error('Debes iniciar sesión para editar un usuario.');
  if (sesion.rol !== 'Admin' && sesion.id_usuario !== id) {
    throw new Error('No tienes permiso para editar este usuario.');
  }

  const actual = await obtenerUsuario(id);
  const pnombre = normalizarTexto(cambios.pnombre ?? actual.pnombre);
  const papellido = normalizarTexto(cambios.papellido ?? actual.papellido);
  if (!pnombre) throw new Error('El nombre es obligatorio.');
  if (!papellido) throw new Error('El apellido es obligatorio.');

  const correo = normalizarCorreo(cambios.correo ?? actual.correo);
  validarCorreo(correo);

  const pass = cambios.pass?.trim() ?? '';
  if (pass) validarPass(pass);

  const cambiaRol = cambios.id_tipo_usuario !== undefined && cambios.id_tipo_usuario !== actual.id_tipo_usuario;
  if (cambiaRol && sesion.rol !== 'Admin') {
    throw new Error('Solo un administrador puede cambiar el rol de un usuario.');
  }
  const idTipo = cambiaRol ? await idTipoBackend(cambios.id_tipo_usuario ?? actual.id_tipo_usuario) : null;

  const { usuario, token } = await solicitar<{ usuario: UsuarioApi; token: string | null }>(`/${id}`, {
    metodo: 'PUT',
    cuerpo: {
      primerNombre: pnombre,
      segundoNombre: normalizarTexto(cambios.snombre ?? actual.snombre),
      primerApellido: papellido,
      segundoApellido: normalizarTexto(cambios.sapellido ?? actual.sapellido),
      email: correo,
      ...(pass ? { password: pass } : {}),
      ...(idTipo !== null ? { idTipoUsuario: { idTipoUsuario: idTipo } } : {}),
    },
  });

  const guardado = aUsuario(usuario);
  // Al editarse a sí mismo, el backend entrega un token con el correo y el rol nuevos
  if (token) guardarSesion(token, guardado);
  return guardado;
}
