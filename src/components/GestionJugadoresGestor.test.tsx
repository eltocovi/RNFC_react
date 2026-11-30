import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as gestor from '../services/gestorJugadores';
import type { JugadorApi } from '../types/Backend';
import GestionJugadoresGestor from './GestionJugadoresGestor';

vi.mock('../services/gestorJugadores');

const OPCIONES: gestor.OpcionesJugador = {
  clubes: [
    { id: 1, nombre: 'Colo-Colo' },
    { id: 2, nombre: 'Rangers' },
  ],
  nacionalidades: [
    { id: 1, nombre: 'Chilena' },
    { id: 2, nombre: 'Argentina' },
  ],
  posiciones: [
    { id: 3, nombre: 'Mediocampista' },
    { id: 4, nombre: 'Delantero' },
  ],
  pies: [
    { id: 1, nombre: 'Derecho' },
    { id: 2, nombre: 'Izquierdo' },
  ],
  dorsales: [{ idJugador: 10, nombre: 'Carlos Palacios', idClub: 1, dorsal: 7 }],
};

// Solo los jugadores creados por la cuenta del gestor (GET /jugadores/mios)
const MIS_JUGADORES: JugadorApi[] = [
  {
    idJugador: 10,
    pNombre: 'Carlos',
    sNombre: null,
    pApellido: 'Palacios',
    sApellido: null,
    fechaNac: '20-07-2000',
    idNacionalidad: 1,
    alturaM: 1.73,
    pieDominante: { idPieDominante: 1, descripcion: 'Derecho' },
    posicionJugador: { idPosicionJugador: 3, descripcion: 'Mediocampista' },
    idClubActual: 1,
    dorsal: 7,
    codigo: null,
  },
];

const campo = (nombre: RegExp) => screen.getByRole('textbox', { name: nombre });

function renderizar() {
  return render(
    <MemoryRouter>
      <GestionJugadoresGestor />
    </MemoryRouter>,
  );
}

describe('components/GestionJugadoresGestor', () => {
  beforeEach(() => {
    vi.mocked(gestor.obtenerOpcionesJugador).mockResolvedValue(OPCIONES);
    vi.mocked(gestor.obtenerMisJugadores).mockResolvedValue(MIS_JUGADORES);
    vi.mocked(gestor.obtenerPerfilEditable).mockResolvedValue(null);
    vi.mocked(gestor.guardarFicha).mockImplementation(async (id) => id ?? 11);
    vi.mocked(gestor.guardarPerfil).mockResolvedValue(undefined);
    vi.mocked(gestor.eliminarJugador).mockResolvedValue(undefined);
  });

  it('C-06 carga solo los jugadores del gestor y permite crear un jugador nuevo', async () => {
    const user = userEvent.setup();
    renderizar();

    expect(await screen.findByText(/Carlos Palacios/)).toBeInTheDocument();
    expect(screen.getByText(/1 jugador registrado/i)).toBeInTheDocument();

    await user.type(campo(/^nombre\s*\*$/i), 'Lucas');
    await user.type(campo(/^apellido\s*\*$/i), 'Cepeda');
    await user.type(screen.getByLabelText(/fecha de nacimiento/i), '2002-10-30');
    await user.selectOptions(screen.getByRole('combobox', { name: /^club\s*\*$/i }), '1');
    await user.selectOptions(screen.getByRole('combobox', { name: /^posición\s*\*$/i }), '4');
    await user.selectOptions(screen.getByRole('combobox', { name: /^pie dominante\s*\*$/i }), '2');
    await user.type(screen.getByRole('spinbutton', { name: /^dorsal$/i }), '32');
    await user.click(screen.getByRole('button', { name: /crear jugador/i }));

    await waitFor(() => {
      expect(gestor.guardarFicha).toHaveBeenCalledWith(
        null,
        expect.objectContaining({
          pNombre: 'Lucas',
          pApellido: 'Cepeda',
          fechaNac: '30-10-2002',
          idNacionalidad: 1,
          idClubActual: 1,
          dorsal: 32,
          posicionJugador: { idPosicionJugador: 4 },
          pieDominante: { idPieDominante: 2 },
        }),
      );
    });
    expect(gestor.guardarPerfil).toHaveBeenCalledWith(11, expect.objectContaining({ trayectoria: [] }));
    expect(await screen.findByRole('status')).toHaveTextContent('Jugador creado con su perfil.');
  });

  it('C-07 y C-08 permite editar un jugador existente y eliminarlo tras confirmar', async () => {
    const user = userEvent.setup();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderizar();
    expect(await screen.findByText(/Carlos Palacios/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^editar$/i }));
    expect(await screen.findByRole('heading', { name: /editar jugador/i })).toBeInTheDocument();
    expect(campo(/^nombre\s*\*$/i)).toHaveValue('Carlos');
    expect(screen.getByLabelText(/fecha de nacimiento/i)).toHaveValue('2000-07-20');

    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => {
      expect(gestor.guardarFicha).toHaveBeenCalledWith(10, expect.objectContaining({ pNombre: 'Carlos', dorsal: 7 }));
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Cambios guardados.');

    // RF-05: eliminar pide confirmación; si se cancela no se borra
    await user.click(screen.getByRole('button', { name: /^eliminar$/i }));
    expect(gestor.eliminarJugador).not.toHaveBeenCalled();

    const consultasAntes = vi.mocked(gestor.obtenerMisJugadores).mock.calls.length;
    await user.click(screen.getByRole('button', { name: /^eliminar$/i }));
    await waitFor(() => expect(gestor.eliminarJugador).toHaveBeenCalledWith(10));
    expect(confirmar).toHaveBeenCalledTimes(2);
    // Después de borrar se vuelve a pedir la lista al backend
    await waitFor(() => expect(gestor.obtenerMisJugadores).toHaveBeenCalledTimes(consultasAntes + 1));
  });

  it('no guarda si faltan los campos obligatorios de la ficha (RF-13)', async () => {
    const user = userEvent.setup();
    renderizar();
    expect(await screen.findByText(/Carlos Palacios/)).toBeInTheDocument();

    await user.type(campo(/^nombre\s*\*$/i), 'Lucas');
    await user.click(screen.getByRole('button', { name: /crear jugador/i }));

    expect(gestor.guardarFicha).not.toHaveBeenCalled();
  });

  it('avisa cuando el dorsal elegido ya lo usa otro jugador del club', async () => {
    const user = userEvent.setup();
    renderizar();
    expect(await screen.findByText(/Carlos Palacios/)).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: /^club\s*\*$/i }), '1');
    await user.type(screen.getByRole('spinbutton', { name: /^dorsal$/i }), '7');

    expect(screen.getByText(/El 7 de Colo-Colo es de Carlos Palacios/)).toBeInTheDocument();
  });

  it('muestra el error si no se pueden cargar los datos', async () => {
    vi.mocked(gestor.obtenerMisJugadores).mockRejectedValue(new Error('No se pudo conectar al servidor. Por favor, intente más tarde.'));
    renderizar();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar al servidor.');
  });
});
