import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { JugadorConClub } from '../types/Jugador';
import JugadorCard from './JugadorCard';

const jugadorBase: JugadorConClub = {
  id: 1,
  nombre: 'Arturo',
  apellido: 'Vidal',
  fechaNacimiento: '1987-05-22',
  nacionalidad: 'Chilena',
  posicion: 'Mediocampista',
  pieDominante: 'Diestro',
  dorsal: 23,
  clubId: 1,
  partidos: 18,
  goles: 4,
};

describe('components/JugadorCard', () => {
  it('C-09 muestra datos del jugador, maneja club opcional y ejecuta onSeleccionar', async () => {
    const user = userEvent.setup();
    const onSeleccionar = vi.fn();

    const { rerender } = render(
      <JugadorCard jugador={jugadorBase} onSeleccionar={onSeleccionar} seleccionado={false} />,
    );

    expect(screen.getByText('Arturo Vidal')).toBeInTheDocument();
    expect(screen.getByText('#23')).toBeInTheDocument();
    expect(screen.getByText('Sin club')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /elegir para mi equipo/i }));
    expect(onSeleccionar).toHaveBeenCalledTimes(1);

    // Estado seleccionado deshabilita el botón
    rerender(<JugadorCard jugador={jugadorBase} onSeleccionar={onSeleccionar} seleccionado={true} />);
    expect(screen.getByRole('button', { name: /ya está en tu equipo/i })).toBeDisabled();
  });

  it('C-10 escapa contenido HTML/script en el nombre (prevención XSS)', () => {
    const jugadorXss: JugadorConClub = {
      ...jugadorBase,
      nombre: '<script>alert(1)</script>',
      apellido: 'Test',
    };

    const { container } = render(<JugadorCard jugador={jugadorXss} />);

    expect(screen.getByText('<script>alert(1)</script> Test')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });
});