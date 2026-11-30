import { beforeEach, describe, expect, it } from 'vitest';
import { simularBackend } from '../test/backend';
import {
  buscarIdJugador,
  fechaIsoBackend,
  idClubPorNombre,
  obtenerCatalogo,
  obtenerClubesBackend,
  obtenerDatosCompeticion,
  obtenerPerfilJugador,
  olvidarDatosBackend,
} from './backend';
describe('services/backend', () => {
  beforeEach(() => {
    olvidarDatosBackend();
  });

  it('S-09 obtiene el catálogo de jugadores y clubes del backend en los tipos de la app', async () => {
    simularBackend();

    const { jugadores, clubes } = await obtenerCatalogo();

    expect(clubes.map((c) => c.nombre)).toEqual(['Colo-Colo', 'Universidad Católica']);
    expect(clubes[0]).toMatchObject({ id: 1, estadio: 'Monumental', entrenador: 'Fernando Ortiz', escudo: '/escudos/colo-colo.webp' });
    // Sin posición válida el jugador no se muestra
    expect(jugadores.map((j) => j.id)).toEqual([100, 101]);
    expect(jugadores[0]).toMatchObject({
      nombre: 'Fernando',
      apellido: 'Zampedri',
      fechaNacimiento: '1988-02-14',
      nacionalidad: 'Argentina',
      posicion: 'Delantero',
      pieDominante: 'Diestro',
      dorsal: 9,
      clubId: 2,
      goles: 23,
      partidos: 29,
      competiciones: [1, 6],
    });
    expect(jugadores[1]).toMatchObject({ dorsal: 0, goles: 5, partidos: 18, nacionalidad: 'Chile', competiciones: [1, 6] });
  });

  it('arma la tabla, los partidos, los goleadores y el campeón de una competición', async () => {
    simularBackend();

    const datos = await obtenerDatosCompeticion(1);

    expect(datos?.competicion).toMatchObject({ id: 1, idBackend: 11, nombre: 'Liga de Primera', tipo: 'Liga' });
    expect(datos?.campeon).toBe('Universidad Católica');
    expect(datos?.tablas[0].filas.map((f) => [f.posicion, f.club, f.puntos])).toEqual([
      [1, 'Universidad Católica', 60],
      [2, 'Colo-Colo', 55],
    ]);
    expect(datos?.partidos).toEqual([
      expect.objectContaining({ id: 500, fecha: '2026-03-01', local: 'Colo-Colo', visita: 'Universidad Católica', golesLocal: 1, golesVisita: 2, penales: null }),
    ]);
    expect(datos?.goleadores.map((g) => [g.posicion, g.jugador, g.goles])).toEqual([
      [1, 'Fernando Zampedri', 20],
      [2, 'Arturo Vidal', 5],
    ]);
    expect(datos?.clubes.map((c) => [c.nombre, c.entrenador])).toEqual([
      ['Colo-Colo', 'Fernando Ortiz'],
      ['Universidad Católica', 'Daniel Garnero'],
    ]);
  });

  it('una copa por eliminación no tiene tabla y registra los penales', async () => {
    simularBackend();

    const datos = await obtenerDatosCompeticion(6);

    expect(datos?.tablas).toEqual([]);
    expect(datos?.partidos[0]).toMatchObject({ fase: 'Final', jornada: null, penales: '5-4' });
    expect(datos?.campeon).toBeNull();
    expect(await obtenerDatosCompeticion(99)).toBeNull();
  });

  it('arma el perfil completo de un jugador con su trayectoria', async () => {
    simularBackend();

    const perfil = await obtenerPerfilJugador(100);

    expect(perfil.jugador).toMatchObject({ nombre: 'Fernando', apellido: 'Zampedri' });
    expect(perfil).toMatchObject({ segundoNombre: 'Matías', altura: 1.86 });
    expect(perfil.club?.nombre).toBe('Universidad Católica');
    expect(perfil.perfil?.apodo).toBe('Toro');
    expect(perfil.trayectoria).toHaveLength(3);
    expect(perfil.goles).toEqual([
      { competicion: 'Liga de Primera', goles: 20, partidos: 25 },
      { competicion: 'Copa Chile', goles: 3, partidos: 4 },
    ]);
  });

  it('un jugador sin perfil se muestra igual y uno inexistente da error', async () => {
    simularBackend();

    const sinPerfil = await obtenerPerfilJugador(101);
    expect(sinPerfil.perfil).toBeNull();
    expect(sinPerfil.trayectoria).toEqual([]);

    await expect(obtenerPerfilJugador(999)).rejects.toThrow('El recurso solicitado no existe.');
  });

  it('S-12 obtiene la lista de clubes desde /backend/api/clubs con su entrenador', async () => {
    const fetchFalso = simularBackend();

    const clubes = await obtenerClubesBackend();

    expect(clubes).toHaveLength(2);
    expect(clubes[0]).toMatchObject({ id: 2, nombre: 'Universidad Católica', entrenador: 'Daniel Garnero' });
    expect(fetchFalso).toHaveBeenCalledWith('/backend/api/clubs', expect.anything());
  });

  it('pide cada recurso una sola vez por sesión y lo vuelve a pedir tras un cambio', async () => {
    const fetchFalso = simularBackend();

    await obtenerClubesBackend();
    await obtenerClubesBackend();
    expect(fetchFalso.mock.calls.filter(([url]) => url === '/backend/api/clubs')).toHaveLength(1);

    olvidarDatosBackend();
    await obtenerClubesBackend();
    expect(fetchFalso.mock.calls.filter(([url]) => url === '/backend/api/clubs')).toHaveLength(2);
  });

  it('busca el jugador del registro que corresponde a un nombre de ESPN', async () => {
    simularBackend();

    expect(await buscarIdJugador('Fernando Zampedri', 'U Católica')).toBe(100);
    expect(await buscarIdJugador('Arturo Vidal')).toBe(101);
    expect(await buscarIdJugador('Lionel Messi')).toBeUndefined();
  });
});

describe('utilidades del backend', () => {
  it('convierte las fechas del backend (dd-MM-yyyy) al formato ISO', () => {
    expect(fechaIsoBackend('14-02-1988')).toBe('1988-02-14');
    expect(fechaIsoBackend(null)).toBeNull();
    expect(fechaIsoBackend('fecha rara')).toBeNull();
  });

  it('relaciona nombres de clubes de otras fuentes con los del registro', () => {
    const clubes = [
      { id: 1, nombre: 'Universidad de Chile', nombreCorto: '', escudo: '' },
      { id: 2, nombre: 'Universidad Católica', nombreCorto: '', escudo: '' },
      { id: 3, nombre: 'Universidad de Chile Femenino', nombreCorto: '', escudo: '' },
    ];
    expect(idClubPorNombre(clubes, 'U de Chile')).toBe(1);
    expect(idClubPorNombre(clubes, 'U Católica')).toBe(2);
    expect(idClubPorNombre(clubes, 'Cobreloa')).toBeUndefined();
  });
});
