import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as clubesService from '../services/clubes';
import * as jugadoresService from '../services/jugadores';
import * as torneoService from '../services/torneo';
import Tournament from './Tournament';

vi.mock('../services/clubes');
vi.mock('../services/jugadores');
vi.mock('../services/torneo');

describe('pages/Tournament', () => {
  beforeEach(() => {
    vi.mocked(torneoService.obtenerPosiciones).mockResolvedValue([
      {
        id: 1,
        posicion: 1,
        clubId: 1,
        club: 'Colo-Colo',
        abreviatura: 'CC',
        pj: 8,
        pg: 6,
        pe: 1,
        pp: 1,
        gf: 18,
        gc: 7,
        puntos: 19,
        ultimosResultados: ['V', 'V', 'E', 'V', 'D'],
      },
    ]);
    vi.mocked(torneoService.obtenerPartidos).mockResolvedValue([
      {
        id: 1,
        jornada: 8,
        fecha: '2026-04-12',
        estado: 'Finalizado',
        local: 'Colo-Colo',
        visita: 'U. de Chile',
        marcador: '2 - 1',
        estadio: 'Monumental',
      },
      {
        id: 2,
        jornada: 9,
        fecha: '2026-04-19',
        estado: 'Programado',
        local: 'U. Católica',
        visita: 'Colo-Colo',
        marcador: 'vs',
        estadio: 'Santa Laura',
      },
    ]);
    vi.mocked(torneoService.obtenerGoleadores).mockResolvedValue([
      { id: 1, jugadorId: 10, golesPenal: 2 },
    ]);
    vi.mocked(jugadoresService.obtenerJugadores).mockResolvedValue([
      {
        id: 10,
        nombre: 'Carlos',
        apellido: 'Palacios',
        fechaNacimiento: '2000-07-20',
        nacionalidad: 'Chilena',
        posicion: 'Mediocampista',
        pieDominante: 'Diestro',
        dorsal: 7,
        clubId: 1,
        partidos: 8,
        goles: 6,
      },
    ]);
    vi.mocked(clubesService.obtenerClubes).mockResolvedValue([
      { id: 1, nombre: 'CSD Colo-Colo', nombreCorto: 'Colo-Colo', ciudad: 'Santiago', fundacion: 1925, escudo: '/cc.png' },
    ]);
  });

  it('P-09 muestra tabla de posiciones, goleadores y cambia de jornada en el fixture', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <Tournament />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Tabla de Posiciones')).toBeInTheDocument();
    expect(screen.getByText('2 - 1')).toBeInTheDocument();
    expect(screen.getByText('Carlos Palacios')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'F9' }));
    expect(screen.getByText('U. Católica')).toBeInTheDocument();
    expect(screen.getByText('Santa Laura')).toBeInTheDocument();
  });
});