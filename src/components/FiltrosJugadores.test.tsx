import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Club } from '../types/Club';
import type { Competicion } from '../types/Estadistica';
import { FILTROS_VACIOS } from '../utils/jugadores';
import FiltrosJugadores from './FiltrosJugadores';

describe('components/FiltrosJugadores', () => {
  it('C-03 notifica cambios en los filtros y ejecuta onLimpiar al pulsar el botón', async () => {
    const user = userEvent.setup();
    const onCambiar = vi.fn();
    const onLimpiar = vi.fn();
    const clubesMock = [{ id: 1, nombre: 'Colo-Colo', nombreCorto: 'Colo-Colo', escudo: '' } as Club];
    const competicionesMock: Competicion[] = [{ id: 5, nombre: 'Copa Chile', tipo: 'Copa', imagen: '' }];

    render(
      <FiltrosJugadores
        filtros={FILTROS_VACIOS}
        competiciones={competicionesMock}
        clubes={clubesMock}
        nacionalidades={['Chile', 'Argentina']}
        onCambiar={onCambiar}
        onLimpiar={onLimpiar}
      />,
    );

    await user.selectOptions(screen.getByLabelText(/club/i), '1');
    expect(onCambiar).toHaveBeenCalledWith({ ...FILTROS_VACIOS, clubId: '1' });

    await user.selectOptions(screen.getByLabelText(/posición/i), 'Delantero');
    expect(onCambiar).toHaveBeenCalledWith({ ...FILTROS_VACIOS, posicion: 'Delantero' });

    await user.selectOptions(screen.getByLabelText(/competición/i), '5');
    expect(onCambiar).toHaveBeenCalledWith({ ...FILTROS_VACIOS, competicionId: '5' });

    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }));
    expect(onLimpiar).toHaveBeenCalledTimes(1);
  });
});
