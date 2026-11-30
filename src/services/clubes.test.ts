import { describe, expect, it, vi } from 'vitest';
import { obtenerClubes } from './clubes';

describe('services/clubes', () => {
  it('S-07 obtiene la lista de clubes desde /api/clubes', async () => {
    const mockClubes = [{ id: 1, nombre: 'Colo-Colo' }];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(mockClubes), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const resultado = await obtenerClubes();

    expect(resultado).toEqual(mockClubes);
    expect(fetchMock).toHaveBeenCalledWith('/api/clubes', {
      method: 'GET',
      headers: undefined,
      body: undefined,
    });
  });
});