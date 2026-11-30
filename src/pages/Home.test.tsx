import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as backend from '../services/backend';
import * as estadisticasService from '../services/estadisticas';
import type { Club } from '../types/Club';
import Home from './Home';

vi.mock('../services/estadisticas', async () => {
  const actual = await vi.importActual<typeof import('../services/estadisticas')>('../services/estadisticas');
  return { ...actual, obtenerEstadisticasPorCompeticion: vi.fn() };
});
vi.mock('../services/backend');

describe('pages/Home', () => {
  beforeEach(() => {
    vi.mocked(backend.buscarIdJugador).mockResolvedValue(undefined);
    vi.mocked(backend.obtenerClubesBackend).mockResolvedValue([
      { id: 1, nombre: 'Colo-Colo' } as Club,
      { id: 2, nombre: 'Universidad Católica' } as Club,
      { id: 3, nombre: 'Cobreloa' } as Club,
    ]);
  });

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
      },
    ]);

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 1, name: /registro nacional del fútbol chileno/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /copa chile/i })).toHaveAttribute('href', '/estadisticas?competicion=5');
    await waitFor(() => {
      expect(screen.getAllByText('Fernando Zampedri').length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText('19').length).toBeGreaterThanOrEqual(1);
    });
    // Cantidad de clubes registrados en el backend
    expect(screen.getByText('Clubes').previousElementSibling).toHaveTextContent('3');
  });

  it('P-02 muestra alerta si falla la carga de estadísticas de Liga de Primera', async () => {
    vi.mocked(estadisticasService.obtenerEstadisticasPorCompeticion).mockRejectedValue(new Error('Error al cargar rankings'));

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );

    const alertas = await screen.findAllByRole('alert');
    expect(alertas.length).toBeGreaterThanOrEqual(1);
    alertas.forEach((alerta) => expect(alerta).toHaveTextContent('Error al cargar rankings'));
  });
});
