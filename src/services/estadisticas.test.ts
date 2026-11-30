import { describe, expect, it, vi } from 'vitest';
import {
  ID_LIGA_PRIMERA,
  obtenerCompeticiones,
  obtenerEstadisticasPorCompeticion,
} from './estadisticas';

describe('services/estadisticas', () => {
  it('S-08 obtiene competiciones y estadísticas filtradas por competición', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: ID_LIGA_PRIMERA, nombre: 'Liga de Primera' }]), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ jugador: 'Arturo Vidal', goles: 5 }]), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const competiciones = await obtenerCompeticiones();
    const estadisticas = await obtenerEstadisticasPorCompeticion(ID_LIGA_PRIMERA);

    expect(competiciones).toHaveLength(1);
    expect(estadisticas[0].jugador).toBe('Arturo Vidal');
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/competiciones', expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `/api/estadisticas?competicionId=${ID_LIGA_PRIMERA}`,
      expect.any(Object),
    );
  });
});