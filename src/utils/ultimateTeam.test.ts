import { describe, expect, it } from 'vitest';
import { CUPO_TITULARES, MAX_RESERVAS, claveEquipo, leerEquipo } from './ultimateTeam';

const CLAVE = claveEquipo(7);

describe('Ultimate Team', () => {
  it('la formación titular es 1-4-3-3 (11 jugadores) con 7 reservas', () => {
    expect(CUPO_TITULARES.map((c) => c.cantidad)).toEqual([1, 4, 3, 3]);
    expect(CUPO_TITULARES.reduce((total, c) => total + c.cantidad, 0)).toBe(11);
    expect(MAX_RESERVAS).toBe(7);
  });

  it('usa una clave distinta por usuario', () => {
    expect(claveEquipo(7)).toBe('rnfc_ultimate_team_7');
    expect(claveEquipo(8)).not.toBe(claveEquipo(7));
  });
});

describe('leerEquipo', () => {
  it('sin nada guardado parte con un equipo vacío y sin error', () => {
    expect(leerEquipo(CLAVE)).toEqual({ equipo: { titulares: [], reservas: [] }, error: '' });
  });

  it('lee un equipo guardado válido', () => {
    localStorage.setItem(CLAVE, JSON.stringify({ titulares: [1, 2, 3], reservas: [4] }));
    expect(leerEquipo(CLAVE)).toEqual({ equipo: { titulares: [1, 2, 3], reservas: [4] }, error: '' });
  });

  it('recorta a 11 titulares y 7 reservas', () => {
    const ids = Array.from({ length: 20 }, (_, i) => i + 1);
    localStorage.setItem(CLAVE, JSON.stringify({ titulares: ids, reservas: ids }));
    const { equipo } = leerEquipo(CLAVE);
    expect(equipo.titulares).toHaveLength(11);
    expect(equipo.reservas).toHaveLength(MAX_RESERVAS);
  });

  it('descarta un equipo con datos inválidos y lo informa', () => {
    localStorage.setItem(CLAVE, JSON.stringify({ titulares: ['uno'], reservas: [] }));
    expect(leerEquipo(CLAVE)).toEqual({
      equipo: { titulares: [], reservas: [] },
      error: 'El equipo guardado no es válido. Se iniciará una selección nueva.',
    });
  });

  it('informa si lo guardado no se puede leer', () => {
    localStorage.setItem(CLAVE, '{no es json');
    expect(leerEquipo(CLAVE).error).toBe('No se pudo leer el equipo guardado en este navegador.');
  });
});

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
