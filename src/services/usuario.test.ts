import { describe, expect, it, vi } from 'vitest';
import {
  borrarUsuario,
  cerrarSesion,
  crearUsuario,
  iniciarSesion,
  nombreCompleto,
  obtenerSesion,
  obtenerUsuarios,
  rolDeUsuario,
  tokenSesion,
} from './usuario';

// JWT con la forma del que firma el backend (solo importan sub y exp; la firma no se valida en el front)
function token(correo: string, segundosDeVida: number): string {
  const base64Url = (datos: object) =>
    btoa(JSON.stringify(datos)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + segundosDeVida;
  return `${base64Url({ alg: 'HS256' })}.${base64Url({ sub: correo, exp })}.firma`;
}

function respuestaLogin(correo: string, tipo: string, segundosDeVida = 3600): Response {
  return new Response(
    JSON.stringify({
      token: token(correo, segundosDeVida),
      usuario: {
        idUsuario: 10,
        idTipoUsuario: { idTipoUsuario: 2, nombre: tipo },
        primerNombre: 'Ana',
        segundoNombre: null,
        primerApellido: 'Rojas',
        segundoApellido: 'Soto',
        email: correo,
        fechaCreacion: '2026-11-30',
      },
    }),
    { status: 200 },
  );
}

describe('iniciarSesion (RF-15)', () => {
  it('pide correo y contraseña antes de llamar al servidor', async () => {
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);
    await expect(iniciarSesion({ correo: '  ', pass: 'secreta123' })).rejects.toThrow('Ingresa tu correo y contraseña.');
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('informa credenciales incorrectas (401)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));
    await expect(iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'mala-clave' })).rejects.toThrow(
      'Correo o contraseña incorrectos.',
    );
    expect(tokenSesion()).toBeNull();
  });

  it('informa cuando el servidor no responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'gestor123' })).rejects.toThrow(
      'No se pudo conectar con el servidor.',
    );
  });

  it('normaliza el correo, guarda la sesión y deduce el rol', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(respuestaLogin('gestor@rnfc.cl', 'GESTOR DEPORTIVO'));
    vi.stubGlobal('fetch', fetchFalso);

    const { sesion } = await iniciarSesion({ correo: '  Gestor@RNFC.cl ', pass: 'gestor123' });

    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).toEqual({ email: 'gestor@rnfc.cl', password: 'gestor123' });
    expect(sesion).toMatchObject({ correo: 'gestor@rnfc.cl', nombre: 'Ana Rojas Soto', rol: 'GestorDeportivo' });
    expect(await obtenerSesion()).toMatchObject({ correo: 'gestor@rnfc.cl', rol: 'GestorDeportivo' });
    expect(tokenSesion()).not.toBeNull();
  });
});

describe('sesión', () => {
  it('un token vencido no cuenta como sesión y se limpia', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('usuario@rnfc.cl', 'USUARIO COMUN', -60)));
    await iniciarSesion({ correo: 'usuario@rnfc.cl', pass: 'usuario123' });

    expect(await obtenerSesion()).toBeNull();
    expect(localStorage.getItem('rnfc_token')).toBeNull();
  });

  it('cerrar sesión borra el token y los datos guardados', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('admin@rnfc.cl', 'ADMINISTRADOR')));
    await iniciarSesion({ correo: 'admin@rnfc.cl', pass: 'admin123' });

    cerrarSesion();

    expect(tokenSesion()).toBeNull();
    expect(await obtenerSesion()).toBeNull();
  });
});

describe('crearUsuario: validaciones del registro', () => {
  const datos = { pnombre: 'Ana', papellido: 'Rojas', correo: 'ana@rnfc.cl', pass: 'segura123' };

  it('rechaza un correo con formato inválido', async () => {
    await expect(crearUsuario({ ...datos, correo: 'ana-rnfc.cl' })).rejects.toThrow('Ingresa un correo electrónico válido.');
  });

  it('rechaza contraseñas de menos de 8 caracteres', async () => {
    await expect(crearUsuario({ ...datos, pass: '1234567' })).rejects.toThrow(
      'La contraseña debe tener al menos 8 caracteres.',
    );
  });

  it('exige nombre y apellido', async () => {
    await expect(crearUsuario({ ...datos, papellido: '   ' })).rejects.toThrow('El nombre y el apellido son obligatorios.');
  });
});

describe('permisos por rol', () => {
  it('sin sesión no se pueden listar usuarios', async () => {
    await expect(obtenerUsuarios()).rejects.toThrow('Debes iniciar sesión para consultar usuarios.');
  });

  it('un gestor no puede listar ni eliminar usuarios', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('gestor@rnfc.cl', 'GESTOR DEPORTIVO')));
    await iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'gestor123' });

    await expect(obtenerUsuarios()).rejects.toThrow('Solo un administrador puede consultar todos los usuarios.');
    await expect(borrarUsuario(99)).rejects.toThrow('Solo un administrador puede eliminar otros usuarios.');
  });

  it('el administrador no puede eliminar su propia cuenta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('admin@rnfc.cl', 'ADMINISTRADOR')));
    await iniciarSesion({ correo: 'admin@rnfc.cl', pass: 'admin123' });

    await expect(borrarUsuario(10)).rejects.toThrow('Solo un administrador puede eliminar otros usuarios.');
  });
});

describe('nombreCompleto y rolDeUsuario', () => {
  it('une los nombres omitiendo los vacíos', () => {
    expect(nombreCompleto({ pnombre: 'Ana', snombre: '', papellido: 'Rojas', sapellido: undefined })).toBe('Ana Rojas');
  });

  it('traduce el tipo de usuario al rol, con usuario común por defecto', () => {
    expect(rolDeUsuario({ id_tipo_usuario: 3 })).toBe('Admin');
    expect(rolDeUsuario({ id_tipo_usuario: 2 })).toBe('GestorDeportivo');
    expect(rolDeUsuario({ id_tipo_usuario: 99 })).toBe('UsuarioComun');
  });
});
