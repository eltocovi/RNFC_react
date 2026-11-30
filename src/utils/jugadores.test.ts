import { describe, expect, it, vi } from 'vitest';
import type { JugadorConClub } from '../types/Jugador';
import {
  FILTROS_VACIOS,
  calcularEdad,
  filtrarJugadores,
  normalizar,
} from './jugadores';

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