import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import * as estadisticasService from '../services/estadisticas';
import Home from './Home';

vi.mock('../services/estadisticas', async () => {
  const actual = await vi.importActual<typeof import('../services/estadisticas')>(
    '../services/estadisticas',
  );
  return {
    ...actual,
    obtenerEstadisticasPorCompeticion: vi.fn(),
  };
});

describe('pages/Home', () => {
  it('P-01 renderiza la portada, competiciones, jugadores destacados y rankings desde el servicio', async () => {
    vi.mocked(estadisticasService.obtenerEstadisticasPorCompeticion).mockResolvedValue([
      {
        id: 1,
        competicionId: 1,
        jugador: 'Fernando Zampedri',
        club: 'Universidad Católica',
        partidos: 25,
        goles: 19,
        asistencias: 3,
        amarillas: 4,
        rojas: 0,
        valoracion: 8.2,
      },
    ]);

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /registro nacional del fútbol chileno/i }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('Fernando Zampedri').length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText('19')).toBeInTheDocument();
    });
  });

  it('P-02 muestra alerta si falla la carga de estadísticas de Liga de Primera', async () => {
    vi.mocked(estadisticasService.obtenerEstadisticasPorCompeticion).mockRejectedValue(
      new Error('Error al cargar rankings'),
    );

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Error al cargar rankings');
  });
});