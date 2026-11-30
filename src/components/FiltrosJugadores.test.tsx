import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Club } from '../types/Club';
import { FILTROS_VACIOS } from '../utils/jugadores';
import FiltrosJugadores from './FiltrosJugadores';

describe('components/FiltrosJugadores', () => {
  it('C-03 notifica cambios en los filtros y ejecuta onLimpiar al pulsar el botón', async () => {
    const user = userEvent.setup();
    const onCambiar = vi.fn();
    const onLimpiar = vi.fn();
    const clubesMock = [{ id: 1, nombreCorto: 'Colo-Colo' } as Club];

    render(
      <FiltrosJugadores
        filtros={FILTROS_VACIOS}
        clubes={clubesMock}
        nacionalidades={['Chilena', 'Argentina']}
        onCambiar={onCambiar}
        onLimpiar={onLimpiar}
      />,
    );

    // Cambiar club
    await user.selectOptions(screen.getByLabelText(/club/i), '1');
    expect(onCambiar).toHaveBeenCalledWith({ ...FILTROS_VACIOS, clubId: '1' });

    // Cambiar posición
    await user.selectOptions(screen.getByLabelText(/posición/i), 'Delantero');
    expect(onCambiar).toHaveBeenCalledWith({ ...FILTROS_VACIOS, posicion: 'Delantero' });

    // Limpiar filtros
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }));
    expect(onLimpiar).toHaveBeenCalledTimes(1);
  });
});