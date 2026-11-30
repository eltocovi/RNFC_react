import { vi } from 'vitest';
import { json } from './sesion';

// Respuestas del backend Spring Boot, con sus nombres de campo
export const RESPUESTAS_BACKEND: Record<string, unknown> = {
  '/backend/api/clubs': [
    { id_club: 2, nombre: 'Universidad Católica', nombre_estadio: 'Claro Arena', id_ciudad: 0, id_entrenador: 20, codigo: 'club-deportivo-universidad-catolica-futbol' },
    { id_club: 1, nombre: 'Colo-Colo', nombre_estadio: 'Monumental', id_ciudad: 0, id_entrenador: 10, codigo: 'club-social-y-deportivo-colo-colo' },
  ],
  '/backend/api/entrenadores': [
    { idEntrenador: 10, pnombre: 'Fernando', papellido: 'Ortiz' },
    { idEntrenador: 20, pnombre: 'Daniel', papellido: 'Garnero' },
  ],
  '/backend/api/jugadores': [
    {
      idJugador: 100, pNombre: 'Fernando', sNombre: 'Matías', pApellido: 'Zampedri', sApellido: null, fechaNac: '14-02-1988',
      idNacionalidad: 2, alturaM: 1.86, pieDominante: { idPieDominante: 1, descripcion: 'Derecho' },
      posicionJugador: { idPosicionJugador: 4, descripcion: 'Delantero' }, idClubActual: 2, dorsal: 9, codigo: 'fernando-zampedri',
    },
    {
      idJugador: 101, pNombre: 'Arturo', sNombre: 'Erasmo', pApellido: 'Vidal', sApellido: 'Pardo', fechaNac: '22-05-1987',
      idNacionalidad: 1, alturaM: 1.8, pieDominante: { idPieDominante: 1, descripcion: 'Derecho' },
      posicionJugador: { idPosicionJugador: 3, descripcion: 'Mediocampista' }, idClubActual: 1, dorsal: null, codigo: 'arturo-vidal',
    },
    {
      idJugador: 102, pNombre: 'Sin', sNombre: null, pApellido: 'Posición', sApellido: null, fechaNac: null,
      idNacionalidad: 1, alturaM: null, pieDominante: null, posicionJugador: null, idClubActual: 1, dorsal: null, codigo: null,
    },
  ],
  '/backend/api/nacionalidades': [
    { id_nacionalidad: 1, nombre: 'Chilena', pais: { nombre: 'Chile' } },
    { id_nacionalidad: 2, nombre: 'Argentina', pais: { nombre: 'Argentina' } },
  ],
  '/backend/api/estadisticas-jugador': [
    { idJugador: 100, idCompeticion: 11, goles: 20, partidosJugados: 25 },
    { idJugador: 100, idCompeticion: 15, goles: 3, partidosJugados: 4 },
    { idJugador: 101, idCompeticion: 11, goles: 5, partidosJugados: 18 },
  ],
  '/backend/api/competiciones': [
    { idCompeticion: 11, nombreCompeticion: 'Liga de Primera', annoTemporada: 2026, tipoCompeticion: { nombreTipoCompeticion: 'Liga' } },
    { idCompeticion: 15, nombreCompeticion: 'Copa Chile', annoTemporada: 2026, tipoCompeticion: { nombreTipoCompeticion: 'Copa' } },
    { idCompeticion: 16, nombreCompeticion: 'Supercopa de Chile', annoTemporada: 2026, tipoCompeticion: { nombreTipoCompeticion: 'Copa' } },
  ],
  '/backend/api/clasificacionliga': [
    { idClub: 2, idCompeticion: 11, grupo: null, puntos: 60, diferenciaGoles: 25, golesAFavor: 55, golesEnContra: 30, partidosJugados: 29, partidosGanados: 18, partidosEmpatados: 6, partidosPerdidos: 5 },
    { idClub: 1, idCompeticion: 11, grupo: null, puntos: 55, diferenciaGoles: 15, golesAFavor: 45, golesEnContra: 30, partidosJugados: 29, partidosGanados: 16, partidosEmpatados: 7, partidosPerdidos: 6 },
  ],
  '/backend/api/partidos': [
    { idPartido: 500, idCompeticion: 11, idClubLocal: 1, idClubVisitante: 2, fase: 'Fase regular', jornada: 1, fechaPartido: '01-03-2026', golesLocal: 1, golesVisitante: 2, penalesLocal: null, penalesVisitante: null, estadio: 'Monumental' },
    { idPartido: 600, idCompeticion: 16, idClubLocal: 2, idClubVisitante: 1, fase: 'Final', jornada: null, fechaPartido: '25-01-2026', golesLocal: 0, golesVisitante: 0, penalesLocal: 5, penalesVisitante: 4, estadio: 'Nacional' },
  ],
  '/backend/api/palmares': [
    { id_palmares: 1, club: { id_club: 2, nombre: 'Universidad Católica' }, anno: '2026-12-31', tipo: 'Liga', nombre_titulo: 'Liga de Primera' },
  ],
  '/backend/api/jugadores/100/perfil': {
    perfil: {
      nombreCompleto: 'Fernando Matías Zampedri', apodo: 'Toro', lugarNacimiento: 'Santa Fe, Argentina', pesoKg: 82,
      posicionDetalle: 'Centrodelantero', debut: '2007, Rosario Central', golesEnClubes: 200, resumen: 'Goleador histórico.',
      fotoUrl: null, fotoMiniaturaUrl: null, fotoAutor: null, fotoLicencia: null, fotoUrlLicencia: null, fotoPagina: null,
      wikipediaUrl: null, fuente: null, licencia: null,
    },
    trayectoria: [
      { idTrayectoria: 1, orden: 1, club: 'Rosario Central', anioDesde: 2007, anioHasta: 2012, actual: false, prestamo: false },
      { idTrayectoria: 2, orden: 2, club: 'Atlético Tucumán', anioDesde: 2012, anioHasta: 2013, actual: false, prestamo: true },
      { idTrayectoria: 3, orden: 3, club: 'Universidad Católica', anioDesde: 2019, anioHasta: null, actual: true, prestamo: false },
    ],
  },
};

// Simula el backend según la URL pedida; las demás URLs responden 404
export function simularBackend() {
  const fetchFalso = vi.fn((url: string) =>
    Promise.resolve(url in RESPUESTAS_BACKEND ? json(RESPUESTAS_BACKEND[url]) : new Response('', { status: 404 })),
  );
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}
