import { afterEach, describe, expect, it, vi } from 'vitest';
import { obtenerClubesLiga } from './espn';

// Cada prueba usa otra liga porque el servicio guarda en caché las respuestas por URL
const EQUIPOS = {
  sports: [
    {
      leagues: [
        {
          teams: [
            {
              team: {
                id: '4138',
                displayName: 'Universidad Católica',
                shortDisplayName: 'U Católica',
                abbreviation: 'UC',
                logos: [{ href: 'https://escudos/uc.png' }],
              },
            },
            {
              team: { id: '6071', displayName: 'Deportes Santa Cruz', shortDisplayName: 'Deportes San', abbreviation: 'DSC' },
            },
          ],
        },
      ],
    },
  ],
};

function respuestaEquipos(): Response {
  return new Response(JSON.stringify(EQUIPOS), { status: 200 });
}

describe('obtenerClubesLiga', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('convierte los equipos de ESPN en clubes de la app', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(respuestaEquipos());
    vi.stubGlobal('fetch', fetchFalso);

    const clubes = await obtenerClubesLiga('prueba.conversion');

    expect(fetchFalso).toHaveBeenCalledWith('/espn/site/v2/sports/soccer/prueba.conversion/teams', expect.anything());
    expect(clubes).toEqual([
      { id: 4138, nombre: 'Universidad Católica', nombreCorto: 'U Católica', escudo: 'https://escudos/uc.png' },
      // ESPN corta el nombre corto ("Deportes San"): se usa el completo
      { id: 6071, nombre: 'Deportes Santa Cruz', nombreCorto: 'Deportes Santa Cruz', escudo: '' },
    ]);
  });

  it('reintenta las consultas que fallan antes de mostrar el error', async () => {
    vi.useFakeTimers();
    const fetchFalso = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('', { status: 500 }))
      .mockResolvedValueOnce(respuestaEquipos());
    vi.stubGlobal('fetch', fetchFalso);

    const promesa = obtenerClubesLiga('prueba.reintento');
    await vi.runAllTimersAsync();

    await expect(promesa).resolves.toHaveLength(2);
    expect(fetchFalso).toHaveBeenCalledTimes(3);
  });

  it('después de 3 intentos fallidos entrega el mensaje de error', async () => {
    vi.useFakeTimers();
    const fetchFalso = vi.fn().mockImplementation(() => Promise.resolve(new Response('', { status: 500 })));
    vi.stubGlobal('fetch', fetchFalso);

    const promesa = obtenerClubesLiga('prueba.falla');
    const verificacion = expect(promesa).rejects.toThrow('Ha ocurrido un error interno. Por favor, intente más tarde.');
    await vi.runAllTimersAsync();

    await verificacion;
    expect(fetchFalso).toHaveBeenCalledTimes(3);
  });

  it('si falla, la siguiente consulta vuelve a pedir los datos (no queda el error en caché)', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(new Response('', { status: 500 }))));
    const primera = obtenerClubesLiga('prueba.cache');
    const verificacion = expect(primera).rejects.toThrow();
    await vi.runAllTimersAsync();
    await verificacion;

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaEquipos()));
    await expect(obtenerClubesLiga('prueba.cache')).resolves.toHaveLength(2);
  });
});
