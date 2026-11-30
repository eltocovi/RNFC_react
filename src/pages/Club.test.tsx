import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as clubesService from '../services/clubes';
import * as jugadoresService from '../services/jugadores';
import type { Club as ClubType } from '../types/Club';
import type { Jugador } from '../types/Jugador';
import Club from './Club';

vi.mock('../services/clubes');
vi.mock('../services/jugadores');

const clubesMock: ClubType[] = [
  { id: 1, nombre: 'CSD Colo-Colo', nombreCorto: 'Colo-Colo', ciudad: 'Santiago', fundacion: 1925, escudo: '/cc.png' },
  { id: 2, nombre: 'Club Universidad de Chile', nombreCorto: 'U. de Chile', ciudad: 'Santiago', fundacion: 1927, escudo: '/uch.png' },
];

const jugadoresMock: Jugador[] = [
  {
    id: 1,
    nombre: 'Arturo',
    apellido: 'Vidal',
    fechaNacimiento: '1987-05-22',
    nacionalidad: 'Chilena',
    posicion: 'Mediocampista',
    pieDominante: 'Diestro',
    dorsal: 23,
    clubId: 1,
    partidos: 20,
    goles: 5,
  },
  {
    id: 2,
    nombre: 'Brayan',
    apellido: 'Cortés',
    fechaNacimiento: '1995-03-11',
    nacionalidad: 'Chilena',
    posicion: 'Arquero',
    pieDominante: 'Diestro',
    dorsal: 1,
    clubId: 1,
    partidos: 25,
    goles: 0,
  },
];

describe('pages/Club', () => {
  beforeEach(() => {
    vi.mocked(clubesService.obtenerClubes).mockResolvedValue(clubesMock);
    vi.mocked(jugadoresService.obtenerJugadores).mockResolvedValue(jugadoresMock);
  });

  it('P-03 muestra el club seleccionado, filtra por posición/búsqueda y cambia de club en el selector', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/clubs/1']}>
        <Routes>
          <Route path="/clubs/:id" element={<Club />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'CSD Colo-Colo' })).toBeInTheDocument();
    expect(screen.getByText('Arturo Vidal')).toBeInTheDocument();
    expect(screen.getByText('Brayan Cortés')).toBeInTheDocument();

    // Filtrar por posición Arqueros
    await user.click(screen.getByRole('button', { name: /arqueros/i }));
    expect(screen.getByText('Brayan Cortés')).toBeInTheDocument();
    expect(screen.queryByText('Arturo Vidal')).not.toBeInTheDocument();

    // Volver a Todos y buscar texto sin coincidencias
    await user.click(screen.getByRole('button', { name: /^todos$/i }));
    await user.type(screen.getByRole('searchbox', { name: /buscar por nombre o dorsal/i }), 'inexistente');
    expect(screen.getByText(/no se encontraron jugadores con esos filtros/i)).toBeInTheDocument();

    // Cambiar de club desde el select
    await user.selectOptions(screen.getByRole('combobox', { name: /seleccionar club/i }), '2');
    expect(await screen.findByRole('heading', { level: 1, name: 'Club Universidad de Chile' })).toBeInTheDocument();
    expect(screen.getByText(/este club aún no tiene jugadores registrados/i)).toBeInTheDocument();
  });

  it('P-04 avisa cuando el ID de club no existe y permite reintentar tras error de red', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <MemoryRouter initialEntries={['/clubs/999']}>
        <Routes>
          <Route path="/clubs/:id" element={<Club />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /club no encontrado/i })).toBeInTheDocument();
    unmount();

    // Simular fallo y reintento exitoso
    vi.mocked(clubesService.obtenerClubes)
      .mockRejectedValueOnce(new Error('Fallo de conexión'))
      .mockResolvedValueOnce(clubesMock);

    render(
      <MemoryRouter initialEntries={['/clubs']}>
        <Routes>
          <Route path="/clubs" element={<Club />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Fallo de conexión');
    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'CSD Colo-Colo' })).toBeInTheDocument();
  });
});