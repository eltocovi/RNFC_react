import { describe, expect, it, vi } from 'vitest';
import { obtenerJson, peticionJson } from './api';

describe('services/api', () => {
  it('S-01 maneja 404, 500, red caída, JSON roto, cuerpo vacío y respuesta exitosa', async () => {
    // 1. Respuesta exitosa con cuerpo JSON
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 })),
    );
    await expect(obtenerJson<{ ok: boolean }>('/api/test')).resolves.toEqual({ ok: true });

    // 2. Cuerpo vacío (ej. DELETE 204/200) -> undefined
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 200 })));
    await expect(peticionJson('/api/test/1', 'DELETE')).resolves.toBeUndefined();

    // 3. Error 404
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
    await expect(peticionJson('/api/no-existe')).rejects.toThrow('El recurso solicitado no existe.');

    // 4. Error 500
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })));
    await expect(peticionJson('/api/error')).rejects.toThrow(
      'Ha ocurrido un error interno. Por favor, intente más tarde.',
    );

    // 5. Error HTTP genérico (ej. 400)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 400 })));
    await expect(peticionJson('/api/bad')).rejects.toThrow('Error 400 al consultar el servidor.');

    // 6. Red caída
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(peticionJson('/api/caido')).rejects.toThrow(
      'No se pudo conectar al servidor. Por favor, intente más tarde.',
    );

    // 7. JSON roto
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{json-roto', { status: 200 })));
    await expect(peticionJson('/api/roto')).rejects.toThrow();
  });
});