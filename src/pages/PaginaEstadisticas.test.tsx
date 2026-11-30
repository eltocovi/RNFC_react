import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as estadisticasService from '../services/estadisticas';
import type { Competicion } from '../types/Estadistica';
import PaginaEstadisticas from './PaginaEstadisticas';

vi.mock('../services/estadisticas', async () => {
  const actual = await vi.importActual<typeof import('../services/estadisticas')>(
    '../services/estadisticas',
  );
  return {
    ...actual,
    obtenerCompeticiones: vi.fn(),
    obtenerEstadisticasPorCompeticion: vi.fn(),
  };
});

describe('pages/PaginaEstadisticas', () => {
  beforeEach(() => {
    vi.mocked(estadisticasService.obtenerCompeticiones).mockResolvedValue([
      { id: 1, nombre: 'Liga de Primera', imagen: '/liga1.png' } as Competicion,
      { id: 2, nombre: 'Copa Chile', imagen: '/copa.png' } as Competicion,
    ]);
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
        valoracion: 8.25,
      },
      {
        id: 2,
        competicionId: 1,
        jugador: 'Carlos Palacios',
        club: 'Colo-Colo',
        partidos: 22,
        goles: 10,
        asistencias: 8,
        amarillas: 5,
        rojas: 1,
        valoracion: 7.9,
      },
    ]);
  });

  it('P-06 muestra destacados, rankings, filtra la tabla por club/texto y ordena por columna', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/estadisticas']}>
        <PaginaEstadisticas />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /top 5 · liga de primera/i })).toBeInTheDocument();
    expect(screen.getAllByText('Fernando Zampedri').length).toBeGreaterThanOrEqual(2);

    // Filtrar por club
    await user.selectOptions(screen.getByRole('combobox', { name: /filtrar por club/i }), 'Colo-Colo');
    expect(screen.getAllByText('Carlos Palacios').length).toBeGreaterThanOrEqual(1);

    // Ordenar por asistencias
    await user.click(screen.getByRole('button', { name: /^a$/i }));
    expect(screen.getAllByText('8').length).toBeGreaterThanOrEqual(1);

    // Cambiar de competición
    await user.click(screen.getByRole('button', { name: /copa chile/i }));
    expect(estadisticasService.obtenerEstadisticasPorCompeticion).toHaveBeenCalledWith(2);
  });
});