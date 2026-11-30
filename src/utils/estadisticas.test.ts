import { describe, expect, it } from 'vitest';
import type { EstadisticaJugador } from '../types/Estadistica';
import { calcularRanking, obtenerLider, ordenarPor } from './estadisticas';

function estadistica(jugador: string, datos: Partial<EstadisticaJugador> = {}): EstadisticaJugador {
  return {
    id: 1,
    competicionId: 1,
    jugador,
    club: 'Club',
    partidos: 0,
    goles: 0,
    asistencias: 0,
    amarillas: 0,
    rojas: 0,
    ...datos,
  };
}

const TABLA: EstadisticaJugador[] = [
  estadistica('Marcelo Correa', { goles: 18, partidos: 28 }),
  estadistica('Fernando Zampedri', { goles: 30, partidos: 29, asistencias: 4 }),
  estadistica('Ángel Ortiz', { goles: 18, partidos: 25 }),
  estadistica('Bruno Ruiz', { goles: 7, asistencias: 9, partidos: 30 }),
  estadistica('Sin Goles', { partidos: 3 }),
];

describe('ordenarPor', () => {
  it('ordena de mayor a menor y desempata por nombre', () => {
    expect(ordenarPor(TABLA, 'goles').map((e) => e.jugador)).toEqual([
      'Fernando Zampedri',
      'Ángel Ortiz',
      'Marcelo Correa',
      'Bruno Ruiz',
      'Sin Goles',
    ]);
  });

  it('no modifica el arreglo original', () => {
    const copia = [...TABLA];
    ordenarPor(TABLA, 'partidos');
    expect(TABLA).toEqual(copia);
  });
});

describe('calcularRanking', () => {
  it('los empates comparten puesto (1, 2, 2, 4)', () => {
    expect(calcularRanking(TABLA, 'goles').map((f) => [f.posicion, f.jugador, f.valor])).toEqual([
      [1, 'Fernando Zampedri', 30],
      [2, 'Ángel Ortiz', 18],
      [2, 'Marcelo Correa', 18],
      [4, 'Bruno Ruiz', 7],
    ]);
  });

  it('deja fuera a quienes tienen 0 en la categoría', () => {
    expect(calcularRanking(TABLA, 'goles').some((f) => f.jugador === 'Sin Goles')).toBe(false);
    expect(calcularRanking(TABLA, 'rojas')).toEqual([]);
  });

  it('respeta el límite de filas', () => {
    expect(calcularRanking(TABLA, 'goles', 2)).toHaveLength(2);
  });
});

describe('obtenerLider', () => {
  it('devuelve al jugador con el valor más alto', () => {
    expect(obtenerLider(TABLA, 'asistencias')?.jugador).toBe('Bruno Ruiz');
    expect(obtenerLider(TABLA, 'partidos')?.jugador).toBe('Bruno Ruiz');
  });

  it('devuelve undefined si no hay datos o todos tienen 0', () => {
    expect(obtenerLider([], 'goles')).toBeUndefined();
    expect(obtenerLider(TABLA, 'amarillas')).toBeUndefined();
  });
});

const estadisticasMock: EstadisticaJugador[] = [
  {
    jugador: 'Carlos Palacios',
    club: 'Colo-Colo',
    goles: 8,
    asistencias: 5,
    partidos: 20,
  } as EstadisticaJugador,
  {
    jugador: 'Arturo Vidal',
    club: 'Colo-Colo',
    goles: 8,
    asistencias: 4,
    partidos: 18,
  } as EstadisticaJugador,
  {
    jugador: 'Fernando Zampedri',
    club: 'Universidad Católica',
    goles: 6,
    asistencias: 2,
    partidos: 22,
  } as EstadisticaJugador,
  {
    jugador: 'Jugador Sin Goles',
    club: 'Rangers',
    goles: 0,
    asistencias: 0,
    partidos: 5,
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
