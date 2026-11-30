import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JugadorConClub } from '../types/Jugador';
import { FILTROS_VACIOS, calcularEdad, filtrarJugadores, normalizar, ordenarPorDorsal } from './jugadores';

function jugador(datos: Partial<JugadorConClub>): JugadorConClub {
  return {
    id: 1,
    nombre: 'Juan',
    apellido: 'Pérez',
    fechaNacimiento: '2000-01-01',
    nacionalidad: 'Chile',
    posicion: 'Defensa',
    pieDominante: 'Diestro',
    dorsal: 4,
    clubId: 1,
    partidos: null,
    goles: null,
    competiciones: [1],
    ...datos,
  };
}

const JUGADORES: JugadorConClub[] = [
  jugador({ id: 1, nombre: 'Claudio', apellido: 'Bravo', posicion: 'Arquero', dorsal: 1, clubId: 1 }),
  jugador({ id: 2, nombre: 'Gary', apellido: 'Medel', posicion: 'Defensa', dorsal: 17, clubId: 2, pieDominante: 'Zurdo' }),
  jugador({
    id: 3,
    nombre: 'Fernando',
    apellido: 'Zampedri',
    posicion: 'Delantero',
    dorsal: 9,
    clubId: 3,
    nacionalidad: 'Argentina',
    competiciones: [1, 5],
  }),
  jugador({ id: 4, nombre: 'Marcelino', apellido: 'Núñez', posicion: 'Mediocampista', dorsal: 6, clubId: 2 }),
];

describe('normalizar', () => {
  it('pasa a minúsculas y quita las tildes', () => {
    expect(normalizar('Núñez CORTÉS')).toBe('nunez cortes');
  });
});

describe('filtrarJugadores (RF-11)', () => {
  it('sin filtros devuelve todos los jugadores', () => {
    expect(filtrarJugadores(JUGADORES, FILTROS_VACIOS)).toHaveLength(4);
  });

  it('busca por nombre o apellido sin importar tildes ni mayúsculas', () => {
    const resultado = filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, texto: '  nunez ' });
    expect(resultado.map((j) => j.id)).toEqual([4]);
  });

  it('busca por dorsal exacto', () => {
    const resultado = filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, texto: '9' });
    expect(resultado.map((j) => j.id)).toEqual([3]);
  });

  it('filtra por posición, club, nacionalidad, pie dominante y competición', () => {
    expect(filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, posicion: 'Arquero' }).map((j) => j.id)).toEqual([1]);
    expect(filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, clubId: '2' }).map((j) => j.id)).toEqual([2, 4]);
    expect(filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, nacionalidad: 'Argentina' }).map((j) => j.id)).toEqual([3]);
    expect(filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, pieDominante: 'Zurdo' }).map((j) => j.id)).toEqual([2]);
    expect(filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, competicionId: '5' }).map((j) => j.id)).toEqual([3]);
  });

  it('combina los filtros activos', () => {
    const resultado = filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, clubId: '2', posicion: 'Defensa' });
    expect(resultado.map((j) => j.id)).toEqual([2]);
  });

  it('devuelve una lista vacía cuando nada coincide', () => {
    expect(filtrarJugadores(JUGADORES, { ...FILTROS_VACIOS, texto: 'Messi' })).toEqual([]);
  });
});

describe('ordenarPorDorsal', () => {
  it('ordena de menor a mayor, deja a los sin dorsal al final y desempata por apellido', () => {
    const plantel = [
      jugador({ nombre: 'Ana', apellido: 'Soto', dorsal: 0 }),
      jugador({ nombre: 'Luis', apellido: 'Rojas', dorsal: 10 }),
      jugador({ nombre: 'Pedro', apellido: 'Araya', dorsal: 0 }),
      jugador({ nombre: 'Iván', apellido: 'Díaz', dorsal: 2 }),
    ];
    expect(ordenarPorDorsal(plantel).map((j) => j.apellido)).toEqual(['Díaz', 'Rojas', 'Araya', 'Soto']);
  });

  it('no modifica el arreglo original', () => {
    const plantel = [jugador({ dorsal: 9 }), jugador({ dorsal: 1 })];
    ordenarPorDorsal(plantel);
    expect(plantel.map((j) => j.dorsal)).toEqual([9, 1]);
  });
});

describe('calcularEdad', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('cuenta los años cumplidos', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T12:00:00'));
    expect(calcularEdad('2000-11-30')).toBe(26);
    expect(calcularEdad('2000-12-01')).toBe(25);
    expect(calcularEdad('1993-01-15')).toBe(33);
  });
});

const jugadoresMock: JugadorConClub[] = [
  {
    id: 1,
    nombre: 'Cristóbal',
    apellido: 'Cortés',
    dorsal: 10,
    posicion: 'Mediocampista',
    clubId: 1,
    nacionalidad: 'Chilena',
    pieDominante: 'Zurdo',
    fechaNacimiento: '2001-11-30',
    partidos: 20,
    goles: 5,
  },
  {
    id: 2,
    nombre: 'Junior',
    apellido: 'Arias',
    dorsal: 9,
    posicion: 'Delantero',
    clubId: 2,
    nacionalidad: 'Uruguaya',
    pieDominante: 'Diestro',
    fechaNacimiento: '1993-05-17',
    partidos: 25,
    goles: 12,
  },
  {
    id: 3,
    nombre: 'Brayan',
    apellido: 'Cortés',
    dorsal: 1,
    posicion: 'Arquero',
    clubId: 1,
    nacionalidad: 'Chilena',
    pieDominante: 'Diestro',
    fechaNacimiento: '1995-03-11',
    partidos: 30,
    goles: 0,
  },
];

describe('utils/jugadores', () => {
  it('U-01 quita tildes y pasa a minúsculas', () => {
    expect(normalizar('Cortés')).toBe('cortes');
  });

  it('U-02 busca por texto sin tildes y por dorsal exacto', () => {
    const porApellido = filtrarJugadores(jugadoresMock, {
      ...FILTROS_VACIOS,
      texto: 'cortes',
    });
    const porDorsal = filtrarJugadores(jugadoresMock, {
      ...FILTROS_VACIOS,
      texto: '10',
    });

    expect(porApellido.map((j) => j.id)).toEqual([1, 3]);
    expect(porDorsal.map((j) => j.id)).toEqual([1]);
  });

  it('U-03 combina filtros activos y devuelve todos con FILTROS_VACIOS', () => {
    const todos = filtrarJugadores(jugadoresMock, FILTROS_VACIOS);
    const filtrados = filtrarJugadores(jugadoresMock, {
      texto: '',
      posicion: 'Mediocampista',
      clubId: '1',
      nacionalidad: 'Chilena',
      pieDominante: 'Zurdo',
      competicionId: '',
    });

    expect(todos).toHaveLength(3);
    expect(filtrados.map((j) => j.id)).toEqual([1]);
  });

  it('U-05 resta un año si aún no cumple y suma el año el día del cumpleaños', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T12:00:00'));

    expect(calcularEdad('2001-12-01')).toBe(24);
    expect(calcularEdad('2001-11-30')).toBe(25);
    expect(calcularEdad('2001-10-15')).toBe(25);
  });
});
