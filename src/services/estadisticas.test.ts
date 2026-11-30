import { describe, expect, it } from 'vitest';
import { simularEspn } from '../test/espn';
import {
  ID_COPA_CHILE,
  ID_LIGA_ASCENSO,
  ID_LIGA_PRIMERA,
  ID_SUPERCOPA,
  obtenerCompeticiones,
  obtenerEstadisticasPorCompeticion,
  obtenerPartidosPorCompeticion,
  rutaCompeticion,
} from './estadisticas';

describe('services/estadisticas', () => {
  it('S-08 obtiene competiciones y estadísticas filtradas por competición', async () => {
    const fetchFalso = simularEspn();

    const competiciones = await obtenerCompeticiones();
    const estadisticas = await obtenerEstadisticasPorCompeticion(ID_LIGA_PRIMERA);

    expect(competiciones.map((c) => c.id)).toEqual([ID_LIGA_PRIMERA, ID_COPA_CHILE, ID_SUPERCOPA]);
    expect(estadisticas.map((e) => e.jugador)).toEqual(['Arturo Vidal', 'Brayan Cortés', 'Fernando Zampedri']);
    expect(estadisticas.every((e) => e.competicionId === ID_LIGA_PRIMERA)).toBe(true);
    expect(estadisticas[2]).toMatchObject({ club: 'U Católica', goles: 30, asistencias: 2, partidos: 29 });
    expect(fetchFalso).toHaveBeenCalledWith('/espn/site/v2/sports/soccer/chi.1/teams', expect.anything());
  });

  it('las competiciones sin datos de ESPN devuelven listas vacías sin consultar', async () => {
    const fetchFalso = simularEspn();

    expect(await obtenerEstadisticasPorCompeticion(ID_LIGA_ASCENSO)).toEqual([]);
    expect(await obtenerPartidosPorCompeticion(ID_LIGA_ASCENSO)).toEqual([]);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('entrega los partidos del más reciente al más antiguo', async () => {
    simularEspn();

    const partidos = await obtenerPartidosPorCompeticion(ID_COPA_CHILE);

    expect(partidos.map((p) => p.id)).toEqual([901, 900]);
  });

  it('cada competición lleva a su página', () => {
    expect(rutaCompeticion(ID_LIGA_PRIMERA)).toBe('/tournaments');
    expect(rutaCompeticion(ID_COPA_CHILE)).toBe(`/estadisticas?competicion=${ID_COPA_CHILE}`);
    expect(rutaCompeticion(ID_LIGA_ASCENSO)).toBe(`/competiciones/${ID_LIGA_ASCENSO}`);
  });
});
