import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import * as usuarioService from '../services/usuario';
import LayoutAplicacion from './LayoutAplicacion';

vi.mock('../services/usuario');
vi.mock('./Navbar', () => ({
  default: ({ sesion }: { sesion: { nombre: string } | null }) => (
    <nav>{sesion ? `Hola ${sesion.nombre}` : 'Invitado'}</nav>
  ),
}));

describe('components/LayoutAplicacion', () => {
  it('C-11 carga la sesión activa al iniciar y renderiza la ruta hija', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.mocked(usuarioService.obtenerSesion).mockResolvedValue({
      id_usuario: 1,
      id_tipo_usuario: 2,
      correo: 'gestor@rnfc.cl',
      nombre: 'Adriana',
      rol: 'GestorDeportivo',
      exp: 9999999999,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<LayoutAplicacion />}>
            <Route path="/" element={<div>Contenido principal</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Hola Adriana')).toBeInTheDocument();
    });
    expect(screen.getByText('Contenido principal')).toBeInTheDocument();
  });
});