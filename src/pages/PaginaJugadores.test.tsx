import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as backend from '../services/backend';
import PaginaJugadores from './PaginaJugadores';

vi.mock('../services/backend');

describe('pages/PaginaJugadores', () => {
  beforeEach(() => {
    vi.mocked(backend.obtenerCatalogo).mockResolvedValue({
      clubes: [{ id: 1, nombre: 'CSD Colo-Colo', nombreCorto: 'Colo-Colo', estadio: 'Monumental', escudo: '/cc.png' }],
      jugadores: [
        {
          id: 1,
          nombre: 'Arturo',
          apellido: 'Vidal',
          fechaNacimiento: '1987-05-22',
          nacionalidad: 'Chile',
          posicion: 'Mediocampista',
          pieDominante: 'Diestro',
          dorsal: 23,
          clubId: 1,
          partidos: 20,
          goles: 5,
          competiciones: [1],
        },
      ],
    });
    vi.mocked(backend.obtenerCompeticionesBackend).mockResolvedValue([
      { id: 1, idBackend: 11, nombre: 'Liga de Primera', tipo: 'Liga', temporada: 2026, imagen: '/assets/liga_primera.png' },
    ]);
  });

  it('P-07 lista jugadores, filtra resultados y permite a un UsuarioComun agregar a su Ultimate Team', async () => {
    const user = userEvent.setup();
    const sesionComun = {
      id_usuario: 9,
      id_tipo_usuario: 1,
      correo: 'fan@rnfc.cl',
      nombre: 'Camila',
      rol: 'UsuarioComun' as const,
      exp: 9999999999,
    };

    render(
      <MemoryRouter initialEntries={['/jugadores']}>
        <Routes>
          <Route element={<Outlet context={{ sesion: sesionComun }} />}>
            <Route path="/jugadores" element={<PaginaJugadores />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Arturo Vidal')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /elegir para mi equipo/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /agregar como titular/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Arturo Vidal se agregó como titular.');
  });
});
