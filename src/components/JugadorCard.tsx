import { Link } from 'react-router';
import type { JugadorConClub, Posicion } from '../types/Jugador';
import { calcularEdad } from '../utils/jugadores';

const COLOR_POSICION: Record<Posicion, string> = {
  Arquero: 'bg-amber-400 text-amber-950',
  Defensa: 'bg-blue-600 text-white',
  Mediocampista: 'bg-green-600 text-white',
  Delantero: 'bg-red-600 text-white',
};

interface Props {
  jugador: JugadorConClub;
  rutaPerfil?: string; // si se indica, el nombre lleva al perfil del jugador
  liga?: string; // liga en que juega su club
  onSeleccionar?: () => void;
  seleccionado?: boolean;
}

export default function JugadorCard({ jugador, rutaPerfil, liga, onSeleccionar, seleccionado = false }: Props) {
  const { club } = jugador;
  const nombre = `${jugador.nombre} ${jugador.apellido}`;

  return (
    <article className="flex flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md">
      {/* Posición y dorsal */}
      <div className="flex items-center justify-between">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${COLOR_POSICION[jugador.posicion]}`}>
          {jugador.posicion}
        </span>
        {jugador.dorsal > 0 && <span className="text-2xl font-black text-rnfc-rojo">#{jugador.dorsal}</span>}
      </div>

      {/* Nombre y club */}
      <h3 className="mt-3 text-lg leading-tight font-bold text-rnfc-azul">
        {rutaPerfil ? (
          <Link to={rutaPerfil} className="hover:text-rnfc-red hover:underline">
            {nombre}
          </Link>
        ) : (
          nombre
        )}
      </h3>
      <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
        {club?.escudo && <img src={club.escudo} alt="" className="h-5 w-5 object-contain" />}
        <span>{club?.nombreCorto ?? 'Sin club'}</span>
      </div>
      {liga && <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-400">{liga}</p>}

      {/* Datos del jugador */}
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-100 pt-3 text-sm">
        <dt className="text-slate-500">Nacionalidad</dt>
        <dd className="text-right font-semibold">{jugador.nacionalidad}</dd>
        <dt className="text-slate-500">Edad</dt>
        <dd className="text-right font-semibold">
          {jugador.fechaNacimiento ? `${calcularEdad(jugador.fechaNacimiento)} años` : 'Sin dato'}
        </dd>
        <dt className="text-slate-500">Pie dominante</dt>
        <dd className="text-right font-semibold">{jugador.pieDominante ?? 'Sin dato'}</dd>
        <dt className="text-slate-500">{jugador.partidos != null ? 'Partidos jugados' : 'Goles'}</dt>
        <dd className="text-right font-semibold">{jugador.partidos ?? jugador.goles ?? 'Sin dato'}</dd>
      </dl>
      {rutaPerfil && (
        <Link to={rutaPerfil} className="mt-3 text-sm font-bold text-rnfc-red hover:underline">
          Ver perfil →
        </Link>
      )}
      {onSeleccionar && (
        <button
          type="button"
          onClick={onSeleccionar}
          disabled={seleccionado}
          className="mt-4 w-full rounded-xl bg-rnfc-blue px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rnfc-red-dark disabled:cursor-not-allowed disabled:bg-emerald-100 disabled:text-emerald-800"
        >
          {seleccionado ? 'Ya está en tu equipo' : 'Elegir para mi equipo'}
        </button>
      )}
    </article>
  );
}
