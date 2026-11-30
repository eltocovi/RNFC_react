// Sesión en el backend (RNFC_Backend_Monolito).
// El login de la app sigue en json-server; con las mismas credenciales se pide también un token
// al backend, que lo exige para crear, editar y borrar jugadores. Las cuentas de prueba del panel
// de login existen en los dos (en el backend, por su seeder).

const TOKEN_KEY = 'rnfc_token_backend';
const URL_LOGIN = '/backend/api/usuarios/login';
// Margen para no usar un token que vence durante la petición
const MARGEN_MS = 30_000;

// Pide el token. Devuelve false si el backend no responde o no reconoce las credenciales
export async function iniciarSesionBackend(correo: string, pass: string): Promise<boolean> {
  cerrarSesionBackend();
  try {
    const respuesta = await fetch(URL_LOGIN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: correo, password: pass }),
    });
    if (!respuesta.ok) return false;
    const { token } = (await respuesta.json()) as { token?: string };
    if (!token) return false;
    localStorage.setItem(TOKEN_KEY, token);
    return true;
  } catch {
    return false;
  }
}

// Token vigente, o null si no hay o ya venció (el backend los emite por 1 hora)
export function tokenBackend(): string | null {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  try {
    const cuerpo = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(cuerpo)) as { exp?: number };
    if (exp && exp * 1000 > Date.now() + MARGEN_MS) return token;
  } catch {
    // Token ilegible: se descarta
  }
  cerrarSesionBackend();
  return null;
}

export function cerrarSesionBackend(): void {
  localStorage.removeItem(TOKEN_KEY);
}
