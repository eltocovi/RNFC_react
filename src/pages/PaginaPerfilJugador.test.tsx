import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { olvidarDatosBackend } from '../services/backend';
import { simularBackend } from '../test/backend';
import PaginaPerfilJugador from './PaginaPerfilJugador';

function renderizar(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/jugadores/:id" element={<PaginaPerfilJugador />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('pages/PaginaPerfilJugador', () => {
  beforeEach(() => {
    olvidarDatosBackend();
  });

  it('muestra el perfil completo: datos, resumen, goles por competición y trayectoria con préstamos', async () => {
    simularBackend();
    renderizar('/jugadores/100');

    expect(await screen.findByRole('heading', { level: 1, name: /zampedri/i })).toBeInTheDocument();
    expect(screen.getByText('Toro')).toBeInTheDocument();
    expect(screen.getByText('Goleador histórico.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Goles en la temporada' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Trayectoria' })).toBeInTheDocument();
    expect(screen.getByText('Rosario Central')).toBeInTheDocument();
    expect(screen.getByText('Préstamo')).toBeInTheDocument();
  });

  it('un jugador sin perfil se muestra sin resumen ni trayectoria', async () => {
    simularBackend();
    renderizar('/jugadores/101');

    expect(await screen.findByRole('heading', { level: 1, name: /vidal/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Trayectoria' })).not.toBeInTheDocument();
  });

  it('avisa cuando el jugador no existe', async () => {
    simularBackend();
    renderizar('/jugadores/999');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('muestra el mensaje de error si el servidor no responde (ERS 3.3.3)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderizar('/jugadores/100');

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar al servidor.');
  });
});
