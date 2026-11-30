import { describe, expect, it, vi } from 'vitest';
import {
  actualizarJugador,
  actualizarParcialJugador,
  crearJugador,
  eliminarJugador,
  obtenerJugadorPorId,
  obtenerJugadores,
  obtenerJugadoresPorClub,
} from './jugadores';

describe('services/jugadores', () => {
  it('S-09 consulta jugadores generales, por club y por id', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 1 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 1, clubId: 2 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1, nombre: 'Alexis' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await obtenerJugadores()).toEqual([{ id: 1 }]);
    expect(await obtenerJugadoresPorClub(2)).toEqual([{ id: 1, clubId: 2 }]);
    expect(await obtenerJugadorPorId(1)).toEqual({ id: 1, nombre: 'Alexis' });

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/jugadores', expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/jugadores?clubId=2', expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/jugadores/1', expect.any(Object));
  });

  it('S-10 crea (POST con partidos y goles en 0), actualiza (PATCH) y elimina (DELETE) jugadores', async () => {
    const nuevo = {
      nombre: 'Lucas',
      apellido: 'Cepeda',
      fechaNacimiento: '2002-10-30',
      nacionalidad: 'Chilena',
      posicion: 'Delantero' as const,
      pieDominante: 'Zurdo' as const,
      dorsal: 32,
      clubId: 1,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 99, ...nuevo, partidos: 0, goles: 0 }), { status: 201 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 99, ...nuevo }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 99, dorsal: 7 }), { status: 200 }))
      .mockResolvedValueOnce(new Response('', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const creado = await crearJugador(nuevo);
    expect(creado.id).toBe(99);
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/jugadores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...nuevo, partidos: 0, goles: 0 }),
    });

    await actualizarJugador(99, nuevo);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/jugadores/99', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nuevo),
    });

    await actualizarParcialJugador(99, { dorsal: 7 });
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/jugadores/99', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dorsal: 7 }),
    });

    await expect(eliminarJugador(99)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/jugadores/99', {
      method: 'DELETE',
      headers: undefined,
      body: undefined,
    });
  });
});