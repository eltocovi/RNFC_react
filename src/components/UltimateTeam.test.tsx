import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as clubesService from '../services/clubes';
import * as jugadoresService from '../services/jugadores';
import type { Club } from '../types/Club';
import type { Jugador } from '../types/Jugador';
import UltimateTeam from './UltimateTeam';

vi.mock('../services/clubes');
vi.mock('../services/jugadores');

const jugadoresMock: Jugador[] = [
  {
    id: 1,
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
  {
    id: 2,
    nombre: 'Gabriel',
    apellido: 'Arias',
    fechaNacimiento: '1987-09-13',
    nacionalidad: 'Chilena',
    posicion: 'Arquero',
    pieDominante: 'Diestro',
    dorsal: 21,
    clubId: 2,
    partidos: 20,
    goles: 0,
  },
];

describe('components/UltimateTeam', () => {
  beforeEach(() => {
    vi.mocked(clubesService.obtenerClubes).mockResolvedValue([
      { id: 1, nombreCorto: 'Colo-Colo' } as Club,
      { id: 2, nombreCorto: 'Racing' } as Club,
    ]);
    vi.mocked(jugadoresService.obtenerJugadores).mockResolvedValue(jugadoresMock);
  });

  it('C-16 permite agregar titular respetando el cupo por posición, agregar reserva y quitar jugadores', async () => {
    const user = userEvent.setup();
    render(<UltimateTeam usuarioId={10} />);

    expect(await screen.findByText('Brayan Cortés')).toBeInTheDocument();

    // Agregar primer arquero como titular (cupo 1/1)
    const botonesTitular = screen.getAllByRole('button', { name: /\+ titular/i });
    await user.click(botonesTitular[0]);

    expect(screen.getByText('Titulares: 1 / 11')).toBeInTheDocument();
    // El segundo arquero ya no puede ser titular porque el cupo de Arquero está lleno
    expect(screen.getByRole('button', { name: /\+ titular/i })).toBeDisabled();

    // Agregar al segundo arquero como reserva
    await user.click(screen.getByRole('button', { name: /\+ reserva/i }));
    expect(screen.getByText('Reservas: 1 / 7')).toBeInTheDocument();

    // Quitar titular
    await user.click(screen.getByRole('button', { name: /quitar a brayan cortés de titulares/i }));
    await waitFor(() => {
      expect(screen.getByText('Titulares: 0 / 11')).toBeInTheDocument();
    });
  });
});