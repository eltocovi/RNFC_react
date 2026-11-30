// Forma de las respuestas del backend (RNFC_Backend_Monolito, rutas /api/...).
// Las fechas vienen como "dd-MM-yyyy"

export interface JugadorApi {
  idJugador: number;
  pNombre: string;
  sNombre: string | null;
  pApellido: string;
  sApellido: string | null;
  fechaNac: string | null;
  idNacionalidad: number;
  alturaM: number | null;
  pieDominante: { idPieDominante: number; descripcion: string } | null;
  posicionJugador: { idPosicionJugador: number; descripcion: string } | null;
  idClubActual: number;
  dorsal: number | null;
  codigo: string | null;
}

export interface ClubApi {
  id_club: number;
  nombre: string;
  nombre_estadio: string;
  id_ciudad: number;
  id_entrenador: number;
  codigo: string | null;
}

export interface EntrenadorApi {
  idEntrenador: number;
  pnombre: string;
  papellido: string;
}

export interface NacionalidadApi {
  id_nacionalidad: number;
  nombre: string;
  pais: { id_pais: number; nombre: string } | null;
}

export interface CompeticionApi {
  idCompeticion: number;
  nombreCompeticion: string;
  annoTemporada: number;
  fechaInicio: string;
  fechaTermino: string;
  tipoCompeticion: { idTipoCompeticion: number; nombreTipoCompeticion: string } | null;
}

export interface PartidoApi {
  idPartido: number;
  idCompeticion: number;
  fase: string | null;
  jornada: number | null;
  idClubLocal: number;
  idClubVisitante: number;
  golesLocal: number;
  golesVisitante: number;
  penalesLocal: number | null;
  penalesVisitante: number | null;
  fechaPartido: string;
  estadio: string | null;
}

export interface ClasificacionApi {
  idClasificacion: number;
  idCompeticion: number;
  idClub: number;
  grupo: string | null;
  puntos: number;
  partidosJugados: number;
  partidosGanados: number;
  partidosEmpatados: number;
  partidosPerdidos: number;
  golesAFavor: number;
  golesEnContra: number;
  diferenciaGoles: number;
}

export interface EstadisticaApi {
  idEstadistica: number;
  idJugador: number;
  idCompeticion: number | null;
  temporada: number | null;
  partidosJugados: number | null;
  goles: number | null;
  asistencias: number | null;
  tarjetasAmarillas: number | null;
  tarjetasRojas: number | null;
}

export interface PalmaresApi {
  id_palmares: number;
  club: ClubApi;
  anno: string; // "AAAA-MM-DD"
  tipo: string;
  nombre_titulo: string;
}

export interface PerfilApi {
  perfil: {
    nombreCompleto: string | null;
    apodo: string | null;
    lugarNacimiento: string | null;
    pesoKg: number | null;
    posicionDetalle: string | null;
    debut: string | null;
    golesEnClubes: number | null;
    resumen: string | null;
    fotoUrl: string | null;
    fotoMiniaturaUrl: string | null;
    fotoAutor: string | null;
    fotoLicencia: string | null;
    fotoUrlLicencia: string | null;
    fotoPagina: string | null;
    wikipediaUrl: string | null;
    fuente: string | null;
    licencia: string | null;
  };
  trayectoria: {
    idTrayectoria: number;
    orden: number;
    club: string;
    anioDesde: number | null;
    anioHasta: number | null;
    actual: boolean;
    prestamo: boolean;
  }[];
}
