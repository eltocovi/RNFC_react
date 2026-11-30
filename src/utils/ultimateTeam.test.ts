import { describe, expect, it } from 'vitest';
import { claveEquipo, leerEquipo } from './ultimateTeam';

describe('utils/ultimateTeam', () => {
  it('U-09 maneja sin datos, JSON roto, ids no enteros y recorta listas largas a 11 y 7', () => {
    const clave = claveEquipo(42);
    expect(clave).toBe('rnfc_ultimate_team_42');

    // 1. Sin datos en localStorage
    expect(leerEquipo(clave)).toEqual({
      equipo: { titulares: [], reservas: [] },
      error: '',
    });

    // 2. JSON roto
    localStorage.setItem(clave, '{json-invalido');
    expect(leerEquipo(clave)).toEqual({
      equipo: { titulares: [], reservas: [] },
      error: 'No se pudo leer el equipo guardado en este navegador.',
    });

    // 3. IDs no enteros o estructura inválida
    localStorage.setItem(clave, JSON.stringify({ titulares: [1, 'dos'], reservas: [3] }));
    expect(leerEquipo(clave)).toEqual({
      equipo: { titulares: [], reservas: [] },
      error: 'El equipo guardado no es válido. Se iniciará una selección nueva.',
    });

    // 4. Listas válidas demasiado largas se recortan a 11 titulares y 7 reservas
    localStorage.setItem(
      clave,
      JSON.stringify({
        titulares: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
        reservas: [14, 15, 16, 17, 18, 19, 20, 21, 22],
      }),
    );
    expect(leerEquipo(clave)).toEqual({
      equipo: {
        titulares: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        reservas: [14, 15, 16, 17, 18, 19, 20],
      },
      error: '',
    });
  });
});