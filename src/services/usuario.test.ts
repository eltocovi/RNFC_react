import { describe, expect, it, vi } from 'vitest';
import { ID_ROL } from '../types/Usuarios';
import {
  borrarUsuario,
  cerrarSesion,
  crearUsuario,
  editarUsuario,
  iniciarSesion,
  nombreCompleto,
  obtenerSesion,
  obtenerUsuario,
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

// Usuario tal como lo entrega la API del backend
function usuarioApi(id: number, correo: string, tipo: string, nombre = 'Ana', apellido = 'Rojas') {
  return {
    idUsuario: id,
    idTipoUsuario: { idTipoUsuario: id, nombre: tipo },
    primerNombre: nombre,
    segundoNombre: null,
    primerApellido: apellido,
    segundoApellido: 'Soto',
    email: correo,
    fechaCreacion: '2026-11-30',
  };
}

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status });
}

function respuestaLogin(correo: string, tipo: string, segundosDeVida = 3600, id = 10): Response {
  return json({ token: token(correo, segundosDeVida), usuario: usuarioApi(id, correo, tipo) });
}

describe('iniciarSesion (RF-15)', () => {
  it('pide correo y contraseña antes de llamar al servidor', async () => {
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);
    await expect(iniciarSesion({ correo: '  ', pass: 'secreta123' })).rejects.toThrow('Ingresa tu correo y contraseña.');
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('informa cuando el servidor no responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'gestor123' })).rejects.toThrow(
      'No se pudo conectar con el servidor.',
    );
  });

  it('normaliza el correo antes de enviarlo', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(respuestaLogin('gestor@rnfc.cl', 'GESTOR DEPORTIVO'));
    vi.stubGlobal('fetch', fetchFalso);

    const { sesion } = await iniciarSesion({ correo: '  Gestor@RNFC.cl ', pass: 'gestor123' });

    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).toEqual({ email: 'gestor@rnfc.cl', password: 'gestor123' });
    expect(sesion).toMatchObject({ correo: 'gestor@rnfc.cl', nombre: 'Ana Rojas Soto' });
  });
});

describe('services/usuario', () => {
  it('S-02 guarda rnfc_token y asigna rol GestorDeportivo en login correcto', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('gestor@rnfc.cl', 'GESTOR DEPORTIVO')));

    const resultado = await iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'gestor123' });

    expect(resultado.sesion.rol).toBe('GestorDeportivo');
    expect(localStorage.getItem('rnfc_token')).toBeTruthy();
    const sesionActiva = await obtenerSesion();
    expect(sesionActiva?.correo).toBe('gestor@rnfc.cl');
    expect(sesionActiva?.rol).toBe('GestorDeportivo');
  });

  it('S-03 lanza error si credenciales no coinciden y no guarda token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));

    await expect(iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'clave-mala' })).rejects.toThrow(
      'Correo o contraseña incorrectos.',
    );
    expect(localStorage.getItem('rnfc_token')).toBeNull();
  });

  it('S-04 devuelve null y limpia localStorage si el token está vencido o manipulado', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T10:00:00Z'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('user@rnfc.cl', 'USUARIO COMUN', 8 * 3600)));

    await iniciarSesion({ correo: 'user@rnfc.cl', pass: 'usuario123' });
    expect(await obtenerSesion()).not.toBeNull();

    // 9 horas después el token de 8 horas ya venció
    vi.setSystemTime(new Date('2026-11-30T19:00:00Z'));
    expect(await obtenerSesion()).toBeNull();
    expect(localStorage.getItem('rnfc_token')).toBeNull();

    localStorage.setItem('rnfc_token', 'header.payload.firma-falsa');
    expect(await obtenerSesion()).toBeNull();
    expect(localStorage.getItem('rnfc_token')).toBeNull();
  });

  it('S-05 valida correo y contraseña antes de llamar a fetch y registra usuario público como UsuarioComun', async () => {
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);
    const datos = { correo: 'nuevo@rnfc.cl', pass: 'clave1234', pnombre: 'Luis', papellido: 'Gómez' };

    await expect(crearUsuario({ ...datos, pass: '1234' })).rejects.toThrow(
      'La contraseña debe tener al menos 8 caracteres.',
    );
    await expect(crearUsuario({ ...datos, correo: 'correo-malo' })).rejects.toThrow('Ingresa un correo electrónico válido.');
    await expect(crearUsuario({ ...datos, papellido: '   ' })).rejects.toThrow('El nombre y el apellido son obligatorios.');
    expect(fetchFalso).not.toHaveBeenCalled();

    // Sin sesión de administrador el rol pedido se ignora: el backend crea un USUARIO COMUN
    fetchFalso.mockResolvedValueOnce(json(usuarioApi(20, 'nuevo@rnfc.cl', 'USUARIO COMUN', 'Luis', 'Gómez'), 201));
    const creado = await crearUsuario({ ...datos, id_tipo_usuario: ID_ROL.Admin });

    expect(creado.id_tipo_usuario).toBe(ID_ROL.UsuarioComun);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).not.toHaveProperty('idTipoUsuario');
  });

  it('S-06 impide que un usuario común cambie su rol y actualiza el token al editar su perfil', async () => {
    const fetchFalso = vi.fn().mockResolvedValueOnce(respuestaLogin('comun@rnfc.cl', 'USUARIO COMUN', 3600, 7));
    vi.stubGlobal('fetch', fetchFalso);
    await iniciarSesion({ correo: 'comun@rnfc.cl', pass: 'usuario123' });
    const tokenAnterior = localStorage.getItem('rnfc_token');
    const actual = usuarioApi(7, 'comun@rnfc.cl', 'USUARIO COMUN', 'Carla', 'Rojas');

    fetchFalso.mockResolvedValueOnce(json(actual));
    await expect(editarUsuario(7, { id_tipo_usuario: ID_ROL.Admin })).rejects.toThrow(
      'Solo un administrador puede cambiar el rol de un usuario.',
    );

    const editado = { ...actual, primerNombre: 'Carla Andrea' };
    fetchFalso
      .mockResolvedValueOnce(json(actual))
      .mockResolvedValueOnce(json({ usuario: editado, token: token('comun@rnfc.cl', 7200) }));

    const actualizado = await editarUsuario(7, { pnombre: 'Carla Andrea' });

    expect(actualizado.pnombre).toBe('Carla Andrea');
    expect(localStorage.getItem('rnfc_token')).not.toBe(tokenAnterior);
    expect((await obtenerSesion())?.nombre).toBe('Carla Andrea Rojas Soto');
  });

  it('S-07 permite a un Admin listar, consultar y eliminar usuarios y bloquea roles sin permiso', async () => {
    cerrarSesion();
    await expect(obtenerUsuarios()).rejects.toThrow('Debes iniciar sesión para consultar usuarios.');
    await expect(obtenerUsuario(2)).rejects.toThrow('Debes iniciar sesión para consultar un usuario.');
    await expect(borrarUsuario(2)).rejects.toThrow('Debes iniciar sesión para eliminar un usuario.');

    const fetchFalso = vi.fn().mockResolvedValueOnce(respuestaLogin('admin@rnfc.cl', 'ADMINISTRADOR', 3600, 1));
    vi.stubGlobal('fetch', fetchFalso);
    await iniciarSesion({ correo: 'admin@rnfc.cl', pass: 'admin123' });

    const otro = usuarioApi(2, 'otro@rnfc.cl', 'USUARIO COMUN');
    fetchFalso
      .mockResolvedValueOnce(json([usuarioApi(1, 'admin@rnfc.cl', 'ADMINISTRADOR'), otro]))
      .mockResolvedValueOnce(json(otro))
      .mockResolvedValueOnce(new Response('', { status: 200 }));

    expect(await obtenerUsuarios()).toHaveLength(2);
    expect((await obtenerUsuario(2)).correo).toBe('otro@rnfc.cl');
    await expect(borrarUsuario(1)).rejects.toThrow('Solo un administrador puede eliminar otros usuarios.');
    await expect(borrarUsuario(2)).resolves.toBeUndefined();
  });
});

describe('sesión y permisos', () => {
  it('cerrar sesión borra el token y los datos guardados', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('admin@rnfc.cl', 'ADMINISTRADOR')));
    await iniciarSesion({ correo: 'admin@rnfc.cl', pass: 'admin123' });

    cerrarSesion();

    expect(tokenSesion()).toBeNull();
    expect(await obtenerSesion()).toBeNull();
  });

  it('un gestor no puede listar ni eliminar usuarios', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaLogin('gestor@rnfc.cl', 'GESTOR DEPORTIVO')));
    await iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'gestor123' });

    await expect(obtenerUsuarios()).rejects.toThrow('Solo un administrador puede consultar todos los usuarios.');
    await expect(borrarUsuario(99)).rejects.toThrow('Solo un administrador puede eliminar otros usuarios.');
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
