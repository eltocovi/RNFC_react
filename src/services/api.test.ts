import { describe, expect, it, vi } from 'vitest';
import { obtenerJson, peticionJson } from './api';

function simularFetch(...respuestas: (Response | Error)[]) {
  const fetchFalso = vi.fn();
  for (const respuesta of respuestas) {
    if (respuesta instanceof Error) fetchFalso.mockRejectedValueOnce(respuesta);
    else fetchFalso.mockResolvedValueOnce(respuesta);
  }
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

describe('peticionJson: mensajes de error amigables (ERS 3.3.3)', () => {
  it('sin conexión con el servidor', async () => {
    simularFetch(new TypeError('Failed to fetch'));
    await expect(obtenerJson('/backend/api/jugadores')).rejects.toThrow(
      'No se pudo conectar al servidor. Por favor, intente más tarde.',
    );
  });

  it('recurso inexistente (404)', async () => {
    simularFetch(new Response('', { status: 404 }));
    await expect(obtenerJson('/backend/api/jugadores/999')).rejects.toThrow('El recurso solicitado no existe.');
  });

  it('error interno del servidor (500)', async () => {
    simularFetch(new Response('', { status: 500 }));
    await expect(obtenerJson('/backend/api/jugadores')).rejects.toThrow(
      'Ha ocurrido un error interno. Por favor, intente más tarde.',
    );
  });

  it('otros códigos de error indican el estado', async () => {
    simularFetch(new Response('', { status: 403 }));
    await expect(obtenerJson('/backend/api/usuarios')).rejects.toThrow('Error 403 al consultar el servidor.');
  });

  it('respuesta que no es JSON', async () => {
    simularFetch(new Response('<html>', { status: 200 }));
    await expect(obtenerJson('/backend/api/jugadores')).rejects.toThrow('La respuesta del servidor no es válida.');
  });
});

describe('peticionJson: respuestas correctas', () => {
  it('devuelve el JSON recibido y pide JSON', async () => {
    const fetchFalso = simularFetch(new Response(JSON.stringify([{ id: 1 }]), { status: 200 }));
    await expect(obtenerJson('/backend/api/clubs')).resolves.toEqual([{ id: 1 }]);
    expect(fetchFalso).toHaveBeenCalledWith(
      '/backend/api/clubs',
      expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json' } }),
    );
  });

  it('acepta respuestas sin cuerpo (por ejemplo un DELETE)', async () => {
    simularFetch(new Response(null, { status: 204 }));
    await expect(peticionJson('/backend/api/jugadores/1', 'DELETE')).resolves.toBeUndefined();
  });

  it('envía el cuerpo como JSON', async () => {
    const fetchFalso = simularFetch(new Response('{"ok":true}', { status: 200 }));
    await peticionJson('/backend/api/algo', 'POST', { nombre: 'RNFC' });
    expect(fetchFalso).toHaveBeenCalledWith(
      '/backend/api/algo',
      expect.objectContaining({
        method: 'POST',
        body: '{"nombre":"RNFC"}',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      }),
    );
  });
});
