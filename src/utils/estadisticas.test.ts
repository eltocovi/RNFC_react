import { describe, expect, it } from 'vitest';
import type { EstadisticaJugador } from '../types/Estadistica';
import { calcularRanking, obtenerLider, ordenarPor } from './estadisticas';

const estadisticasMock: EstadisticaJugador[] = [
  {
    jugador: 'Carlos Palacios',
    club: 'Colo-Colo',
    goles: 8,
    asistencias: 5,
    partidos: 20,
    valoracion: 7.6,
  } as EstadisticaJugador,
  {
    jugador: 'Arturo Vidal',
    club: 'Colo-Colo',
    goles: 8,
    asistencias: 4,
    partidos: 18,
    valoracion: 7.8,
  } as EstadisticaJugador,
  {
    jugador: 'Fernando Zampedri',
    club: 'Universidad Católica',
    goles: 6,
    asistencias: 2,
    partidos: 22,
    valoracion: 7.5,
  } as EstadisticaJugador,
  {
    jugador: 'Jugador Sin Goles',
    club: 'Rangers',
    goles: 0,
    asistencias: 0,
    partidos: 5,
    valoracion: 6.1,
  } as EstadisticaJugador,
];

describe('utils/estadisticas', () => {
  it('U-06 ordena de mayor a menor y desempata por nombre', () => {
    const resultado = ordenarPor(estadisticasMock, 'goles');

    expect(resultado.map((e) => e.jugador)).toEqual([
      'Arturo Vidal',
      'Carlos Palacios',
      'Fernando Zampedri',
      'Jugador Sin Goles',
    ]);
  });

  it('U-07 calcula puestos con empates (1, 1, 3), excluye valores 0 y respeta el límite', () => {
    const ranking = calcularRanking(estadisticasMock, 'goles', 3);

    expect(ranking).toEqual([
      { posicion: 1, jugador: 'Arturo Vidal', club: 'Colo-Colo', valor: 8 },
      { posicion: 1, jugador: 'Carlos Palacios', club: 'Colo-Colo', valor: 8 },
      { posicion: 3, jugador: 'Fernando Zampedri', club: 'Universidad Católica', valor: 6 },
    ]);

    const top2 = calcularRanking(estadisticasMock, 'goles', 2);
    expect(top2).toHaveLength(2);
  });

  it('U-08 devuelve el líder o undefined si la lista está vacía o todos tienen 0', () => {
    expect(obtenerLider(estadisticasMock, 'goles')?.jugador).toBe('Arturo Vidal');
    expect(obtenerLider([], 'goles')).toBeUndefined();

    const todosEnCero = estadisticasMock.map((e) => ({ ...e, goles: 0 }));
    expect(obtenerLider(todosEnCero, 'goles')).toBeUndefined();
  });
});