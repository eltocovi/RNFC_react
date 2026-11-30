import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Club } from '../types/Club';
import ClubBanner from './ClubBanner';

describe('components/ClubBanner', () => {
  it('C-02 muestra escudo, nombre, estadio, entrenador y cantidad de jugadores', () => {
    const clubMock: Club = {
      id: 1,
      nombre: 'Club Social y Deportivo Colo-Colo',
      nombreCorto: 'Colo-Colo',
      escudo: '/escudos/colo-colo.webp',
      estadio: 'Monumental',
      entrenador: 'Fernando Ortiz',
    };

    render(<ClubBanner club={clubMock} cantidadJugadores={28} />);

    expect(screen.getByRole('heading', { name: /club social y deportivo colo-colo/i })).toBeInTheDocument();
    expect(screen.getByAltText(/escudo de colo-colo/i)).toHaveAttribute('src', '/escudos/colo-colo.webp');
    expect(screen.getByText('Estadio Monumental')).toBeInTheDocument();
    expect(screen.getByText('Fernando Ortiz')).toBeInTheDocument();
    expect(screen.getByText('28')).toBeInTheDocument();
  });

  it('sin escudo ni datos muestra las iniciales y "Sin dato"', () => {
    render(<ClubBanner club={{ id: 2, nombre: 'Deportes La Serena', nombreCorto: 'La Serena', escudo: '' }} cantidadJugadores={0} />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('DS')).toBeInTheDocument();
    expect(screen.getByText('Estadio sin dato')).toBeInTheDocument();
    expect(screen.getByText('Sin dato')).toBeInTheDocument();
  });
});
