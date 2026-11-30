import type { Club } from './Club';

export type Posicion = 'Arquero' | 'Defensa' | 'Mediocampista' | 'Delantero';
export const POSICIONES: Posicion[] = ['Arquero', 'Defensa', 'Mediocampista', 'Delantero'];

export type PieDominante = 'Diestro' | 'Zurdo' | 'Ambidiestro';

// Jugador tal como viene de la API
export interface Jugador {
  id: number;
  nombre: string;
  apellido: string;
  fechaNacimiento: string; // "AAAA-MM-DD"
  nacionalidad: string;
  posicion: Posicion;
  pieDominante?: PieDominante; // ESPN no lo entrega
  dorsal: number;
  clubId: number;
  partidos: number | null; // null = sin dato
  goles: number | null;
  competiciones?: number[]; // ids de las competiciones en que aparece
}

// Jugador con los datos de su club ya unidos
export interface JugadorConClub extends Jugador {
  club?: Club;
}
