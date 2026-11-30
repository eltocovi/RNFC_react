import { describe, expect, it, vi } from 'vitest';
import { ID_ROL } from '../types/Usuarios';
import {
  borrarUsuario,
  cerrarSesion,
  crearUsuario,
  editarUsuario,
  iniciarSesion,
  obtenerSesion,
  obtenerUsuario,
  obtenerUsuarios,
} from './usuario';

const HASH_CLAVE_1234 = 'd6e8f8a4b21c6a094466353f3e8c0283f3d33b8b1a74903152c151b4b8b8e2e3';

async function sha256Hex(texto: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

describe('services/usuario', () => {
  it('S-02 guarda rnfc_token y asigna rol GestorDeportivo en login correcto', async () => {
    const passHash = await sha256Hex('clave1234');
    const usuarioDb = {
      id: 10,
      id_tipo_usuario: ID_ROL.GestorDeportivo,
      correo: 'gestor@rnfc.cl',
      pass: passHash,
      fecha_creacion: '2026-01-01',
      pnombre: 'Ana',
      snombre: '',
      papellido: 'Silva',
      sapellido: '',
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify([usuarioDb]), { status: 200 })),
    );

    const resultado = await iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'clave1234' });

    expect(resultado.sesion.rol).toBe('GestorDeportivo');
    expect(localStorage.getItem('rnfc_token')).toBeTruthy();

    const sesionActiva = await obtenerSesion();
    expect(sesionActiva?.correo).toBe('gestor@rnfc.cl');
    expect(sesionActiva?.rol).toBe('GestorDeportivo');
  });

  it('S-03 lanza error si credenciales no coinciden y no guarda token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 })));

    await expect(
      iniciarSesion({ correo: 'gestor@rnfc.cl', pass: 'clave-mala' }),
    ).rejects.toThrow('Correo o contraseña incorrectos.');

    expect(localStorage.getItem('rnfc_token')).toBeNull();
  });

  it('S-04 devuelve null y limpia localStorage si el token está vencido o manipulado', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T10:00:00Z'));

    const passHash = await sha256Hex('clave1234');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              id: 5,
              id_tipo_usuario: ID_ROL.UsuarioComun,
              correo: 'user@rnfc.cl',
              pass: passHash,
              fecha_creacion: '2026-01-01',
              pnombre: 'Juan',
              snombre: '',
              papellido: 'Pérez',
              sapellido: '',
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    await iniciarSesion({ correo: 'user@rnfc.cl', pass: 'clave1234' });
    expect(await obtenerSesion()).not.toBeNull();

    vi.setSystemTime(new Date('2026-11-30T19:00:00Z'));
    expect(await obtenerSesion()).toBeNull();
    expect(localStorage.getItem('rnfc_token')).toBeNull();

    localStorage.setItem('rnfc_token', 'header.payload.firma-falsa');
    expect(await obtenerSesion()).toBeNull();
    expect(localStorage.getItem('rnfc_token')).toBeNull();

    cerrarSesion();
  });

  it('S-05 valida correo y contraseña antes de llamar a fetch y registra usuario público como UsuarioComun', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      crearUsuario({
        correo: 'nuevo@rnfc.cl',
        pass: '1234',
        pnombre: 'Luis',
        snombre: '',
        papellido: 'Gómez',
        sapellido: '',
      }),
    ).rejects.toThrow('La contraseña debe tener al menos 8 caracteres.');
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(
      crearUsuario({
        correo: 'correo-malo',
        pass: 'clave1234',
        pnombre: 'Luis',
        snombre: '',
        papellido: 'Gómez',
        sapellido: '',
      }),
    ).rejects.toThrow('Ingresa un correo electrónico válido.');
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 20,
            id_tipo_usuario: ID_ROL.UsuarioComun,
            correo: 'nuevo@rnfc.cl',
            pass: HASH_CLAVE_1234,
            fecha_creacion: '2026-11-30',
            pnombre: 'Luis',
            snombre: '',
            papellido: 'Gómez',
            sapellido: '',
          }),
          { status: 201 },
        ),
      );

    const creado = await crearUsuario({
      correo: 'nuevo@rnfc.cl',
      pass: 'clave1234',
      pnombre: 'Luis',
      snombre: '',
      papellido: 'Gómez',
      sapellido: '',
      id_tipo_usuario: ID_ROL.Admin,
    });

    expect(creado.id_tipo_usuario).toBe(ID_ROL.UsuarioComun);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('S-06 impide que un usuario común cambie su rol y actualiza el token al editar su perfil', async () => {
    const passHash = await sha256Hex('clave1234');
    const usuarioBase = {
      id: 7,
      id_tipo_usuario: ID_ROL.UsuarioComun,
      correo: 'comun@rnfc.cl',
      pass: passHash,
      fecha_creacion: '2026-01-01',
      pnombre: 'Carla',
      snombre: '',
      papellido: 'Rojas',
      sapellido: '',
    };

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify([usuarioBase]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await iniciarSesion({ correo: 'comun@rnfc.cl', pass: 'clave1234' });
    const tokenAnterior = localStorage.getItem('rnfc_token');

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(usuarioBase), { status: 200 }));
    await expect(editarUsuario(7, { id_tipo_usuario: ID_ROL.Admin })).rejects.toThrow(
      'Solo un administrador puede cambiar el rol de un usuario.',
    );

    const usuarioEditado = { ...usuarioBase, pnombre: 'Carla Andrea' };
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify(usuarioBase), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(usuarioEditado), { status: 200 }));

    const actualizado = await editarUsuario(7, { pnombre: 'Carla Andrea' });
    expect(actualizado.pnombre).toBe('Carla Andrea');
    expect(localStorage.getItem('rnfc_token')).not.toBe(tokenAnterior);

    const sesionActualizada = await obtenerSesion();
    expect(sesionActualizada?.nombre).toBe('Carla Andrea Rojas');
  });

  it('S-07 permite a un Admin listar, consultar y eliminar usuarios y bloquea roles sin permiso', async () => {
    const passHash = await sha256Hex('clave1234');
    const adminDb = {
      id: 1,
      id_tipo_usuario: ID_ROL.Admin,
      correo: 'admin@rnfc.cl',
      pass: passHash,
      fecha_creacion: '2026-01-01',
      pnombre: 'Admin',
      snombre: '',
      papellido: 'RNFC',
      sapellido: '',
    };
    const otroDb = { ...adminDb, id: 2, id_tipo_usuario: ID_ROL.UsuarioComun, correo: 'otro@rnfc.cl' };

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify([adminDb]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    cerrarSesion();
    await expect(obtenerUsuarios()).rejects.toThrow('Debes iniciar sesión para consultar usuarios.');
    await expect(obtenerUsuario(2)).rejects.toThrow('Debes iniciar sesión para consultar un usuario.');
    await expect(borrarUsuario(2)).rejects.toThrow('Debes iniciar sesión para eliminar un usuario.');

    await iniciarSesion({ correo: 'admin@rnfc.cl', pass: 'clave1234' });

    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([adminDb, otroDb]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(otroDb), { status: 200 }))
      .mockResolvedValueOnce(new Response('', { status: 200 }));

    const lista = await obtenerUsuarios();
    expect(lista).toHaveLength(2);

    const uno = await obtenerUsuario(2);
    expect(uno.correo).toBe('otro@rnfc.cl');

    await expect(borrarUsuario(1)).rejects.toThrow('Solo un administrador puede eliminar otros usuarios.');
    await expect(borrarUsuario(2)).resolves.toBeUndefined();
  });
});