import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { olvidarDatosBackend } from '../services/backend';
import { simularBackend } from '../test/backend';
import PaginaCompeticion from './PaginaCompeticion';

function renderizar(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/competiciones/:id" element={<PaginaCompeticion />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('pages/PaginaCompeticion', () => {
  beforeEach(() => {
    olvidarDatosBackend();
  });

  it('muestra la tabla de posiciones, el campeón, los partidos y los goleadores de una liga', async () => {
    simularBackend();
    renderizar('/competiciones/1');

    expect(await screen.findByRole('heading', { level: 1, name: 'Liga de Primera' })).toBeInTheDocument();
    const tablas = screen.getByRole('region', { name: 'Tablas de posiciones' });
    const filas = within(tablas).getAllByRole('row');
    expect(filas[1]).toHaveTextContent('Universidad Católica');
    expect(filas[2]).toHaveTextContent('Colo-Colo');
    expect(screen.getAllByText('Universidad Católica').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Fernando Zampedri').length).toBeGreaterThanOrEqual(1);
  });

  it('una copa por eliminación avisa que no tiene tabla de posiciones', async () => {
    simularBackend();
    renderizar('/competiciones/6');

    expect(await screen.findByRole('heading', { level: 1, name: 'Supercopa de Chile' })).toBeInTheDocument();
    expect(screen.getByText(/no tiene tabla de posiciones/i)).toBeInTheDocument();
  });

  it('avisa cuando la competición no existe', async () => {
    simularBackend();
    renderizar('/competiciones/99');

    expect(await screen.findByRole('heading', { name: /competición no encontrada/i })).toBeInTheDocument();
  });

  it('muestra el mensaje de error si el servidor no responde (ERS 3.3.3)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderizar('/competiciones/1');

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar al servidor.');
  });
});
