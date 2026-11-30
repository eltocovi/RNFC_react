import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as backend from '../services/backend';
import * as gestor from '../services/gestorJugadores';
import * as usuarioService from '../services/usuario';
import { ID_ROL } from '../types/Usuarios';
import UserPerfil from './UserPerfil';

vi.mock('../services/backend');
vi.mock('../services/gestorJugadores');
vi.mock('../services/usuario', async () => {
  const actual = await vi.importActual<typeof import('../services/usuario')>('../services/usuario');
  return {
    ...actual,
    iniciarSesion: vi.fn(),
    crearUsuario: vi.fn(),
    obtenerUsuario: vi.fn(),
    obtenerUsuarios: vi.fn(),
    editarUsuario: vi.fn(),
    borrarUsuario: vi.fn(),
  };
});

describe('pages/UserPerfil', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(backend.obtenerCatalogo).mockResolvedValue({ clubes: [], jugadores: [] });
    vi.mocked(gestor.obtenerMisJugadores).mockResolvedValue([]);
    vi.mocked(gestor.obtenerOpcionesJugador).mockResolvedValue({ clubes: [], nacionalidades: [], posiciones: [], pies: [], dorsales: [] });
  });

  it('P-10 permite iniciar sesión y registrar una cuenta nueva cuando no hay sesión', async () => {
    const user = userEvent.setup();
    const refrescarSesion = vi.fn().mockResolvedValue(null);
    vi.mocked(usuarioService.iniciarSesion).mockResolvedValue({
      token: 'tok',
      sesion: {
        id_usuario: 1,
        id_tipo_usuario: ID_ROL.UsuarioComun,
        correo: 'usuario@rnfc.cl',
        nombre: 'Camila Rojas',
        rol: 'UsuarioComun',
        exp: 9999999999,
      },
      usuario: {
        id: 1,
        id_tipo_usuario: ID_ROL.UsuarioComun,
        correo: 'usuario@rnfc.cl',
        fecha_creacion: '2026-01-10',
        pnombre: 'Camila',
        snombre: '',
        papellido: 'Rojas',
        sapellido: '',
      },
    });
    vi.mocked(usuarioService.crearUsuario).mockResolvedValue({
      id: 3,
      id_tipo_usuario: ID_ROL.UsuarioComun,
      correo: 'nueva@rnfc.cl',
      fecha_creacion: '2026-01-10',
      pnombre: 'Ana',
      snombre: '',
      papellido: 'Soto',
      sapellido: '',
    });

    render(
      <MemoryRouter>
        <Routes>
          <Route
            element={
              <Outlet
                context={{
                  sesion: null,
                  cargandoSesion: false,
                  refrescarSesion,
                  cerrarSesion: vi.fn(),
                }}
              />
            }
          >
            <Route path="/" element={<UserPerfil />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/correo electrónico/i), 'usuario@rnfc.cl');
    await user.type(screen.getByLabelText(/^contraseña/i), 'usuario123');
    await user.click(screen.getByRole('button', { name: /^ingresar$/i }));

    await waitFor(() => {
      expect(usuarioService.iniciarSesion).toHaveBeenCalledWith({
        correo: 'usuario@rnfc.cl',
        pass: 'usuario123',
      });
    });

    await user.click(screen.getByRole('button', { name: /crear cuenta/i }));
    expect(screen.getByRole('heading', { name: /crea tu cuenta/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/primer nombre/i), 'Ana');
    await user.type(screen.getByLabelText(/primer apellido/i), 'Soto');
    await user.type(screen.getByLabelText(/correo electrónico/i), 'nueva@rnfc.cl');
    await user.type(screen.getByLabelText(/^contraseña/i), 'clave1234');
    await user.type(screen.getByLabelText(/confirmar contraseña/i), 'clave1234');
    await user.click(screen.getAllByRole('button', { name: /^crear cuenta$/i })[1]);

    await waitFor(() => {
      expect(usuarioService.crearUsuario).toHaveBeenCalled();
    });
  });

  it('P-11 muestra el panel de administrador, permite editar y eliminar usuarios', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const adminUsuario = {
      id: 1,
      id_tipo_usuario: ID_ROL.Admin,
      correo: 'admin@rnfc.cl',
      fecha_creacion: '2026-01-01',
      pnombre: 'Admin',
      snombre: '',
      papellido: 'RNFC',
      sapellido: '',
    };
    const otroUsuario = {
      id: 2,
      id_tipo_usuario: ID_ROL.UsuarioComun,
      correo: 'camila@rnfc.cl',
      fecha_creacion: '2026-02-01',
      pnombre: 'Camila',
      snombre: '',
      papellido: 'Rojas',
      sapellido: '',
    };

    vi.mocked(usuarioService.obtenerUsuario).mockImplementation(async (id) =>
      id === 1 ? adminUsuario : otroUsuario,
    );
    vi.mocked(usuarioService.obtenerUsuarios).mockResolvedValue([adminUsuario, otroUsuario]);
    vi.mocked(usuarioService.editarUsuario).mockResolvedValue({
      ...otroUsuario,
      pnombre: 'Camila Paz',
    });
    vi.mocked(usuarioService.borrarUsuario).mockResolvedValue(undefined);

    const sesionAdmin = {
      id_usuario: 1,
      id_tipo_usuario: ID_ROL.Admin,
      correo: 'admin@rnfc.cl',
      nombre: 'Admin RNFC',
      rol: 'Admin' as const,
      exp: 9999999999,
    };

    render(
      <MemoryRouter>
        <Routes>
          <Route
            element={
              <Outlet
                context={{
                  sesion: sesionAdmin,
                  cargandoSesion: false,
                  refrescarSesion: vi.fn().mockResolvedValue(sesionAdmin),
                  cerrarSesion: vi.fn(),
                }}
              />
            }
          >
            <Route path="/" element={<UserPerfil />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Administración de usuarios')).toBeInTheDocument();
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();

    const botonesAdministrar = screen.getAllByRole('button', { name: /administrar/i });
    await user.click(botonesAdministrar[2]);

    expect(await screen.findByRole('heading', { name: /editar usuario #2/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /guardar usuario/i }));
    expect(await screen.findByText('Usuario actualizado correctamente.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /eliminar usuario/i }));
    await waitFor(() => {
      expect(usuarioService.borrarUsuario).toHaveBeenCalledWith(2);
    });
  });

  it('P-13 muestra gestión de jugadores para GestorDeportivo y permite navegar a configuración de usuario', async () => {
    const user = userEvent.setup();
    const gestorUsuario = {
      id: 5,
      id_tipo_usuario: ID_ROL.GestorDeportivo,
      correo: 'gestor@rnfc.cl',
      fecha_creacion: '2026-01-01',
      pnombre: 'Ana',
      snombre: '',
      papellido: 'Silva',
      sapellido: '',
    };
    vi.mocked(usuarioService.obtenerUsuario).mockResolvedValue(gestorUsuario);
    vi.mocked(usuarioService.editarUsuario).mockResolvedValue({ ...gestorUsuario, pnombre: 'Ana María' });

    const sesionGestor = {
      id_usuario: 5,
      id_tipo_usuario: ID_ROL.GestorDeportivo,
      correo: 'gestor@rnfc.cl',
      nombre: 'Ana Silva',
      rol: 'GestorDeportivo' as const,
      exp: 9999999999,
    };

    render(
      <MemoryRouter>
        <Routes>
          <Route
            element={
              <Outlet
                context={{
                  sesion: sesionGestor,
                  cargandoSesion: false,
                  refrescarSesion: vi.fn().mockResolvedValue(sesionGestor),
                  cerrarSesion: vi.fn(),
                }}
              />
            }
          >
            <Route path="/" element={<UserPerfil />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /mis jugadores/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /configuración de usuario/i }));
    expect(await screen.findByRole('heading', { name: /datos personales/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText('Datos personales actualizados correctamente.')).toBeInTheDocument();
  });
});