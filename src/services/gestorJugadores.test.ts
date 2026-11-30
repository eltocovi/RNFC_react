import { describe, expect, it, vi } from 'vitest';
import { json, sesionDePrueba } from '../test/sesion';
import { eliminarJugador, guardarFicha, obtenerMisJugadores } from './gestorJugadores';
import type { FichaJugador } from './gestorJugadores';
import { SESION_VENCIDA } from './usuario';

const FICHA: FichaJugador = {
  pNombre: 'Lucas',
  sNombre: '',
  pApellido: 'Cepeda',
  sApellido: '',
  fechaNac: '30-10-2002',
  idNacionalidad: 1,
  idClubActual: 1,
  alturaM: 1.75,
  dorsal: 32,
  pieDominante: { idPieDominante: 2 },
  posicionJugador: { idPosicionJugador: 4 },
};

describe('services/gestorJugadores', () => {
  it('S-10 crea (POST), edita (PUT) y elimina (DELETE) jugadores con el token de la sesión', async () => {
    sesionDePrueba('GestorDeportivo', 'gestor@rnfc.cl');
    const fetchFalso = vi
      .fn()
      .mockResolvedValueOnce(json({ idJugador: 99, ...FICHA }, 201))
      .mockResolvedValueOnce(json({ idJugador: 99, ...FICHA, dorsal: 7 }))
      .mockResolvedValueOnce(new Response('', { status: 200 }));
    vi.stubGlobal('fetch', fetchFalso);

    expect(await guardarFicha(null, FICHA)).toBe(99);
    expect(await guardarFicha(99, { ...FICHA, dorsal: 7 })).toBe(99);
    await expect(eliminarJugador(99)).resolves.toBeUndefined();

    const llamadas = fetchFalso.mock.calls.map(([url, opciones]) => [url, opciones.method]);
    expect(llamadas).toEqual([
      ['/backend/api/jugadores', 'POST'],
      ['/backend/api/jugadores/99', 'PUT'],
      ['/backend/api/jugadores/99', 'DELETE'],
    ]);
    expect(fetchFalso.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${localStorage.getItem('rnfc_token')}`);
    expect(JSON.parse(fetchFalso.mock.calls[1][1].body)).toMatchObject({ dorsal: 7, pApellido: 'Cepeda' });
  });

  it('consulta solo los jugadores creados por la cuenta (/jugadores/mios)', async () => {
    sesionDePrueba('GestorDeportivo', 'gestor@rnfc.cl');
    const fetchFalso = vi.fn().mockResolvedValue(json([{ idJugador: 5 }]));
    vi.stubGlobal('fetch', fetchFalso);

    expect(await obtenerMisJugadores()).toEqual([{ idJugador: 5 }]);
    expect(fetchFalso).toHaveBeenCalledWith('/backend/api/jugadores/mios', expect.objectContaining({ method: 'GET' }));
  });

  it('sin sesión no llama al servidor y avisa que la sesión venció', async () => {
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);

    await expect(guardarFicha(null, FICHA)).rejects.toThrow(SESION_VENCIDA);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('traduce los errores del backend a mensajes en pantalla', async () => {
    sesionDePrueba('GestorDeportivo', 'gestor@rnfc.cl');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json({ dorsal: 'El dorsal debe estar entre 1 y 99' }, 400))
        .mockResolvedValueOnce(new Response('', { status: 403 }))
        .mockResolvedValueOnce(new Response('', { status: 500 })),
    );

    await expect(guardarFicha(null, { ...FICHA, dorsal: 150 })).rejects.toThrow('El dorsal debe estar entre 1 y 99');
    await expect(eliminarJugador(1)).rejects.toThrow('No tienes permiso para cambiar este jugador.');
    await expect(eliminarJugador(1)).rejects.toThrow('Ha ocurrido un error interno. Por favor, intente más tarde.');
  });
});
