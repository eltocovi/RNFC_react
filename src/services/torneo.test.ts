import { describe, expect, it } from 'vitest';
import { simularEspn } from '../test/espn';
import { obtenerGoleadores, obtenerPartidos, obtenerPosiciones } from './torneo';

describe('services/torneo', () => {
  it('S-11 obtiene tabla de posiciones, partidos y goleadores del torneo', async () => {
    const fetchFalso = simularEspn();

    const posiciones = await obtenerPosiciones('torneo.prueba');
    const partidos = await obtenerPartidos('torneo.prueba');
    const goleadores = await obtenerGoleadores('torneo.prueba');

    expect(posiciones.map((p) => [p.posicion, p.club, p.puntos])).toEqual([
      [1, 'U Católica', 60],
      [2, 'Colo-Colo', 55],
    ]);
    // Último partido jugado: Colo-Colo ganó 2-1 a la UC
    expect(posiciones.find((p) => p.club === 'Colo-Colo')?.ultimosResultados).toEqual(['V']);
    expect(posiciones.find((p) => p.club === 'U Católica')?.ultimosResultados).toEqual(['D']);

    expect(partidos).toHaveLength(2);
    expect(partidos.find((p) => p.id === 900)).toMatchObject({ local: 'Colo-Colo', visita: 'U Católica', marcador: '2 - 1', estado: 'Finalizado' });
    expect(partidos.find((p) => p.id === 901)).toMatchObject({ marcador: 'vs', estado: 'Programado' });

    expect(goleadores.map((g) => g.jugadorId)).toEqual([21, 11]);
    expect(fetchFalso).toHaveBeenCalledWith('/espn/v2/sports/soccer/torneo.prueba/standings', expect.anything());
  });
});
