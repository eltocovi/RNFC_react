import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TarjetaRanking from './TarjetaRanking';

describe('components/TarjetaRanking', () => {
  it('C-15 muestra filas del ranking y mensaje vacío cuando no hay registros', () => {
    const { rerender } = render(
      <TarjetaRanking
        titulo="Goleadores"
        unidad="Goles"
        tipo="goles"
        filas={[
          { posicion: 1, jugador: 'Fernando Zampedri', club: 'Universidad Católica', valor: 15 },
          { posicion: 2, jugador: 'Carlos Palacios', club: 'Colo-Colo', valor: 10 },
        ]}
      />,
    );

    expect(screen.getByText('Goleadores')).toBeInTheDocument();
    expect(screen.getByText('Fernando Zampedri')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('Carlos Palacios')).toBeInTheDocument();

    rerender(<TarjetaRanking titulo="Asistencias" unidad="Asist." tipo="asistencias" filas={[]} />);
    expect(screen.getByText(/sin registros en esta categoría/i)).toBeInTheDocument();
  });
});