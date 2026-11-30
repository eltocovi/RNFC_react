import { describe, expect, it, vi } from 'vitest';
import { obtenerGoleadores, obtenerPartidos, obtenerPosiciones } from './torneo';

describe('services/torneo', () => {
  it('S-11 obtiene tabla de posiciones, partidos y goleadores del torneo', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ posicion: 1 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 10 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ goles: 15 }]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await obtenerPosiciones()).toEqual([{ posicion: 1 }]);
    expect(await obtenerPartidos()).toEqual([{ id: 10 }]);
    expect(await obtenerGoleadores()).toEqual([{ goles: 15 }]);

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/posiciones', expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/partidos', expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/goleadores', expect.any(Object));
  });
});