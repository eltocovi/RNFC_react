import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as clubesService from '../services/clubes';
import * as jugadoresService from '../services/jugadores';
import type { Club } from '../types/Club';
import type { Jugador } from '../types/Jugador';
import GestionJugadoresGestor from './GestionJugadoresGestor';

vi.mock('../services/clubes');
vi.mock('../services/jugadores');

const clubesMock: Club[] = [
  { id: 1, nombre: 'Colo-Colo', nombreCorto: 'Colo-Colo' } as Club,
  { id: 2, nombre: 'Rangers', nombreCorto: 'Rangers' } as Club,
];

const jugadoresMock: Jugador[] = [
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
    gestorId: 5,
    partidos: 20,
    goles: 8,
  },
  {
    id: 99,
    nombre: 'Otro',
    apellido: 'Gestor',
    fechaNacimiento: '1999-01-01',
    nacionalidad: 'Chilena',
    posicion: 'Defensa',
    pieDominante: 'Zurdo',
    dorsal: 4,
    clubId: 2,
    gestorId: 999,
    partidos: 10,
    goles: 0,
  },
];

describe('components/GestionJugadoresGestor', () => {
  beforeEach(() => {
    vi.mocked(clubesService.obtenerClubes).mockResolvedValue(clubesMock);
    vi.mocked(jugadoresService.obtenerJugadores).mockResolvedValue(jugadoresMock);
    vi.mocked(jugadoresService.crearJugador).mockResolvedValue({
      ...jugadoresMock[0],
      id: 11,
      nombre: 'Lucas',
      apellido: 'Cepeda',
    });
    vi.mocked(jugadoresService.actualizarJugador).mockResolvedValue(jugadoresMock[0]);
    vi.mocked(jugadoresService.eliminarJugador).mockResolvedValue(undefined);
  });

  it('C-06 carga solo los jugadores del gestor y permite crear un jugador nuevo', async () => {
    const user = userEvent.setup();
    render(<GestionJugadoresGestor gestorId={5} />);

    // Filtra por gestorId (muestra a Carlos Palacios y oculta al de gestorId 999)
    expect(await screen.findByText('Carlos Palacios')).toBeInTheDocument();
    expect(screen.queryByText('Otro Gestor')).not.toBeInTheDocument();
    expect(screen.getByText(/1 jugador registrado/i)).toBeInTheDocument();

    // Llenar formulario para crear
    await user.type(screen.getByLabelText(/^nombre/i), 'Lucas');
    await user.type(screen.getByLabelText(/^apellido/i), 'Cepeda');
    await user.type(screen.getByLabelText(/fecha de nacimiento/i), '2002-10-30');
    await user.type(screen.getByLabelText(/nacionalidad/i), 'Chilena');
    await user.type(screen.getByLabelText(/dorsal/i), '32');
    await user.selectOptions(screen.getByLabelText(/posición/i), 'Delantero');
    await user.selectOptions(screen.getByLabelText(/pie dominante/i), 'Zurdo');
    await user.selectOptions(screen.getByLabelText(/club/i), '1');

    await user.click(screen.getByRole('button', { name: /crear jugador/i }));

    await waitFor(() => {
      expect(jugadoresService.crearJugador).toHaveBeenCalledWith({
        nombre: 'Lucas',
        apellido: 'Cepeda',
        fechaNacimiento: '2002-10-30',
        nacionalidad: 'Chilena',
        dorsal: 32,
        posicion: 'Delantero',
        pieDominante: 'Zurdo',
        clubId: 1,
        gestorId: 5,
      });
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Jugador creado correctamente.');
  });

  it('C-07 y C-08 permite editar un jugador existente y eliminarlo tras confirmar', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<GestionJugadoresGestor gestorId={5} />);
    expect(await screen.findByText('Carlos Palacios')).toBeInTheDocument();

    // Editar
    await user.click(screen.getByRole('button', { name: /^editar$/i }));
    expect(screen.getByRole('heading', { name: /editar jugador/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Carlos');

    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => {
      expect(jugadoresService.actualizarJugador).toHaveBeenCalledWith(10, expect.objectContaining({ nombre: 'Carlos' }));
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Jugador actualizado correctamente.');

    // Eliminar
    await user.click(screen.getByRole('button', { name: /^eliminar$/i }));
    await waitFor(() => {
      expect(jugadoresService.eliminarJugador).toHaveBeenCalledWith(10);
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Jugador eliminado correctamente.');
  });
});