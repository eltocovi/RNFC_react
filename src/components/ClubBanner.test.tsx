import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Club } from '../types/Club';
import ClubBanner from './ClubBanner';

describe('components/ClubBanner', () => {
  it('C-02 muestra escudo, nombre, fundación, ciudad y cantidad de jugadores', () => {
    const clubMock: Club = {
      id: 1,
      nombre: 'Club Social y Deportivo Colo-Colo',
      nombreCorto: 'Colo-Colo',
      ciudad: 'Santiago',
      fundacion: 1925,
      escudo: '/escudos/colocolo.png',
    } as Club;

    render(<ClubBanner club={clubMock} cantidadJugadores={28} />);

    expect(screen.getByRole('heading', { name: /club social y deportivo colo-colo/i })).toBeInTheDocument();
    expect(screen.getByAltText(/escudo de colo-colo/i)).toHaveAttribute('src', '/escudos/colocolo.png');
    expect(screen.getByText(/fundado en 1925/i)).toBeInTheDocument();
    expect(screen.getAllByText('Santiago')).toHaveLength(2);
    expect(screen.getByText('28')).toBeInTheDocument();
  });
});