import { ID_ROL } from '../types/Usuarios';
import type { RolUsuario } from '../types/Usuarios';

// JWT con la forma del que firma el backend (solo importan sub y exp; la firma no se valida en el front)
export function tokenDePrueba(correo: string, segundosDeVida = 3600): string {
  const base64Url = (datos: object) =>
    btoa(JSON.stringify(datos)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + segundosDeVida;
  return `${base64Url({ alg: 'HS256' })}.${base64Url({ sub: correo, exp })}.firma`;
}

// Deja guardada una sesión vigente, como la que queda después de iniciar sesión
export function sesionDePrueba(rol: RolUsuario, correo = `${rol.toLowerCase()}@rnfc.cl`, id = 1): void {
  const token = tokenDePrueba(correo);
  const exp = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp as number;
  localStorage.setItem('rnfc_token', token);
  localStorage.setItem(
    'rnfc_sesion',
    JSON.stringify({ id_usuario: id, id_tipo_usuario: ID_ROL[rol], correo, nombre: 'Persona de Prueba', rol, exp }),
  );
}

// Respuesta JSON para simular el backend
export function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status });
}
