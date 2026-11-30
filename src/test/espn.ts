import { vi } from 'vitest';
import { json } from './sesion';

// Respuestas mínimas de la API de ESPN (solo los campos que usa services/espn.ts)
const EQUIPOS = {
  sports: [
    {
      leagues: [
        {
          teams: [
            { team: { id: '1', displayName: 'Colo-Colo', shortDisplayName: 'Colo-Colo', abbreviation: 'CC', logos: [{ href: '/escudos/colo-colo.webp' }] } },
            { team: { id: '2', displayName: 'Universidad Católica', shortDisplayName: 'U Católica', abbreviation: 'UC' } },
          ],
        },
      ],
    },
  ],
};

function estadisticas(partidos: number, goles: number, asistencias: number) {
  return {
    splits: {
      categories: [
        {
          stats: [
            { name: 'appearances', value: partidos },
            { name: 'totalGoals', value: goles },
            { name: 'goalAssists', value: asistencias },
            { name: 'yellowCards', value: 1 },
            { name: 'redCards', value: 0 },
          ],
        },
      ],
    },
  };
}

const PLANTELES: Record<string, unknown> = {
  '1': {
    athletes: [
      { id: '11', firstName: 'Arturo', lastName: 'Vidal', displayName: 'Arturo Vidal', citizenship: 'Chile', jersey: '23', position: { abbreviation: 'M' }, statistics: estadisticas(18, 8, 4) },
      { id: '12', firstName: 'Brayan', lastName: 'Cortés', displayName: 'Brayan Cortés', citizenship: 'Chile', jersey: '1', position: { abbreviation: 'G' }, statistics: estadisticas(20, 0, 0) },
    ],
  },
  '2': {
    athletes: [
      { id: '21', firstName: 'Fernando', lastName: 'Zampedri', displayName: 'Fernando Zampedri', citizenship: 'Argentina', jersey: '9', position: { abbreviation: 'F' }, statistics: estadisticas(29, 30, 2) },
    ],
  },
};

function evento(id: string, fecha: string, local: string, visita: string, marcador: [string, string], estado: 'pre' | 'post') {
  return {
    id,
    date: fecha,
    competitions: [
      {
        venue: { fullName: 'Estadio Monumental' },
        status: { type: { state: estado, completed: estado === 'post', shortDetail: '' } },
        competitors: [
          { homeAway: 'home', score: { displayValue: marcador[0] }, team: { id: local, displayName: local === '1' ? 'Colo-Colo' : 'Universidad Católica', shortDisplayName: local === '1' ? 'Colo-Colo' : 'U Católica' } },
          { homeAway: 'away', score: { displayValue: marcador[1] }, team: { id: visita, displayName: visita === '1' ? 'Colo-Colo' : 'Universidad Católica', shortDisplayName: visita === '1' ? 'Colo-Colo' : 'U Católica' } },
        ],
      },
    ],
  };
}

const CALENDARIO = {
  events: [
    evento('900', '2026-10-01T20:00Z', '1', '2', ['2', '1'], 'post'),
    evento('901', '2026-12-05T20:00Z', '2', '1', ['0', '0'], 'pre'),
  ],
};

const TABLA = {
  children: [
    {
      standings: {
        entries: [
          { team: { id: '2', displayName: 'Universidad Católica', abbreviation: 'UC' }, stats: [{ name: 'rank', value: 1 }, { name: 'points', value: 60 }, { name: 'gamesPlayed', value: 29 }] },
          { team: { id: '1', displayName: 'Colo-Colo', abbreviation: 'CC' }, stats: [{ name: 'rank', value: 2 }, { name: 'points', value: 55 }, { name: 'gamesPlayed', value: 29 }] },
        ],
      },
    },
  ],
};

// Simula ESPN según la URL pedida; las demás URLs responden 404
export function respuestaEspn(url: string): Response {
  const plantel = url.match(/\/teams\/(\d+)\/roster/);
  if (plantel) return json(PLANTELES[plantel[1]] ?? { athletes: [] });
  if (/\/teams\/\d+\/schedule/.test(url)) return json(CALENDARIO);
  if (/\/teams$/.test(url)) return json(EQUIPOS);
  if (url.endsWith('/standings')) return json(TABLA);
  return new Response('', { status: 404 });
}

export function simularEspn() {
  const fetchFalso = vi.fn((url: string) => Promise.resolve(respuestaEspn(url)));
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}
