import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerDatosCompeticion } from '../services/backend';
import type { DatosCompeticion, PartidoCompeticion } from '../services/backend';

const COLUMNAS_TABLA = ['POS', 'CLUB', 'PJ', 'PG', 'PE', 'PP', 'GF', 'GC', 'DIF', 'PTS'];

// "2026-11-21" -> "Sábado, 21 de noviembre"
function formatearFecha(fecha: string | null): string {
  if (!fecha) return 'Fecha por confirmar';
  const texto = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Agrupa los partidos por fase y, dentro de la fase, por jornada (si la tienen)
function agruparPartidos(partidos: PartidoCompeticion[]) {
  const fases = new Map<string, PartidoCompeticion[]>();
  for (const partido of partidos) {
    if (!fases.has(partido.fase)) fases.set(partido.fase, []);
    fases.get(partido.fase)?.push(partido);
  }
  return [...fases].map(([fase, lista]) => ({
    fase,
    jornadas: [...new Set(lista.map((p) => p.jornada).filter((j): j is number => j != null))].sort((a, b) => a - b),
    partidos: lista,
  }));
}

export default function PaginaCompeticion() {
  const { id } = useParams();
  const [datos, setDatos] = useState<DatosCompeticion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [faseElegida, setFaseElegida] = useState<string | null>(null);
  const [jornadaElegida, setJornadaElegida] = useState<number | null>(null);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      setCargando(true);
      try {
        const resultado = await obtenerDatosCompeticion(Number(id));
        if (!activo) return;
        setDatos(resultado);
        setFaseElegida(null);
        setJornadaElegida(null);
        setError(null);
      } catch (e) {
        if (!activo) return;
        setError(e instanceof Error ? e.message : 'Ocurrió un error inesperado.');
      } finally {
        if (activo) setCargando(false);
      }
    }
    void cargar();
    return () => {
      activo = false;
    };
  }, [id, intento]);

  if (cargando) {
    return <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 text-center text-slate-500">Cargando competición...</main>;
  }

  if (error) {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setIntento((actual) => actual + 1)}
            className="mt-4 rounded-full bg-rnfc-red px-5 py-2 text-sm font-semibold text-white hover:bg-rnfc-red-dark"
          >
            Reintentar
          </button>
        </div>
      </main>
    );
  }

  if (!datos) {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Competición no encontrada</h1>
          <Link to="/#competiciones" className="mt-4 inline-block font-semibold text-rnfc-red hover:underline">
            Ver competiciones
          </Link>
        </div>
      </main>
    );
  }

  const { competicion, campeon, tablas, partidos, goleadores, clubes } = datos;
  const fases = agruparPartidos(partidos);
  // Por defecto, la última fase y la última jornada con partidos
  const fase = fases.find((f) => f.fase === faseElegida) ?? fases.at(-1);
  const jornada = jornadaElegida != null && fase?.jornadas.includes(jornadaElegida) ? jornadaElegida : fase?.jornadas.at(-1);
  const partidosVisibles = fase ? fase.partidos.filter((p) => jornada == null || p.jornada === jornada) : [];

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-2xl bg-linear-to-r from-[#ba1325] via-[#851020] to-[#25101a] p-6 text-white shadow-xl sm:p-9">
        <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-white p-3 shadow-xl">
            <img src={competicion.imagen} alt="" className="max-h-full max-w-full object-contain" />
          </div>
          <div className="flex-1 text-center md:text-left">
            <span className="rounded-full bg-[#f6b426] px-3 py-1 text-[11px] font-bold uppercase text-black">
              Temporada {competicion.temporada}
            </span>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{competicion.nombre}</h1>
            <dl className="mt-5 grid max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
              {[
                ['Clubes', String(clubes.length)],
                ['Partidos registrados', String(partidos.length)],
                ['Campeón', campeon ?? 'Por definir'],
              ].map(([etiqueta, valor]) => (
                <div key={etiqueta} className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
                  <dt className="text-[11px] text-white/70">{etiqueta}</dt>
                  <dd className="text-sm font-bold">{valor}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-8" aria-label="Tablas de posiciones">
          {tablas.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
              Esta competición no tiene tabla de posiciones (se juega por eliminación directa).
            </p>
          )}
          {tablas.map(({ grupo, filas }) => (
            <div key={grupo ?? 'tabla'} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <h2 className="border-b border-slate-100 p-5 text-base font-bold text-slate-900">
                {grupo ?? 'Tabla de posiciones'}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      {COLUMNAS_TABLA.map((titulo) => (
                        <th key={titulo} scope="col" className="px-3 py-3 text-center first:w-12">{titulo}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filas.map((fila) => (
                      <tr key={fila.clubId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-center font-bold text-slate-500">{fila.posicion}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-800">
                          <Link to={`/clubs/${fila.clubId}`} className="hover:text-rnfc-red">{fila.club}</Link>
                        </td>
                        {[fila.pj, fila.pg, fila.pe, fila.pp, fila.gf, fila.gc].map((dato, i) => (
                          <td key={i} className="px-2 py-2.5 text-center">{dato}</td>
                        ))}
                        <td className={`px-2 py-2.5 text-center font-semibold ${fila.dif > 0 ? 'text-emerald-600' : fila.dif < 0 ? 'text-red-500' : 'text-slate-500'}`}>
                          {fila.dif > 0 ? `+${fila.dif}` : fila.dif}
                        </td>
                        <td className="px-3 py-2.5 text-center text-sm font-black text-blue-600">{fila.puntos}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="titulo-clubes">
            <h2 id="titulo-clubes" className="mb-4 text-base font-bold text-slate-900">Clubes participantes</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {clubes.map((club) => (
                <li key={club.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-sm">
                  <Link to={`/clubs/${club.id}`} className="font-bold text-slate-800 hover:text-rnfc-red">{club.nombre}</Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {club.estadio ? `Estadio ${club.estadio}` : 'Estadio sin dato'}
                    {club.entrenador ? ` · DT ${club.entrenador}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </section>

        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="titulo-partidos">
            <h2 id="titulo-partidos" className="text-sm font-bold text-slate-800">Partidos</h2>
            {fases.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">
                No hay partidos con fecha registrados.
              </p>
            ) : (
              <>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <label className="flex-1 text-xs text-slate-500">
                    Fase
                    <select
                      value={fase?.fase}
                      onChange={(e) => {
                        setFaseElegida(e.target.value);
                        setJornadaElegida(null);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700"
                    >
                      {fases.map((f) => <option key={f.fase} value={f.fase}>{f.fase}</option>)}
                    </select>
                  </label>
                  {fase && fase.jornadas.length > 0 && (
                    <label className="text-xs text-slate-500 sm:w-28">
                      Fecha
                      <select
                        value={jornada}
                        onChange={(e) => setJornadaElegida(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700"
                      >
                        {fase.jornadas.map((j) => <option key={j} value={j}>Fecha {j}</option>)}
                      </select>
                    </label>
                  )}
                </div>
                <div className="mt-4 space-y-3">
                  {partidosVisibles.map((partido) => (
                    <article key={partido.id} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                      <p className="mb-2 text-[11px] text-slate-500">{formatearFecha(partido.fecha)}</p>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="w-2/5 font-bold text-slate-800">{partido.local}</span>
                        <span className="rounded border border-slate-200 bg-white px-2.5 py-1 text-center font-black text-slate-900 shadow-sm">
                          {partido.golesLocal} - {partido.golesVisita}
                          {partido.penales && <span className="block text-[10px] font-semibold text-slate-500">({partido.penales} pen.)</span>}
                        </span>
                        <span className="w-2/5 text-right font-bold text-slate-800">{partido.visita}</span>
                      </div>
                      {partido.estadio && <p className="mt-2 text-center text-[10px] text-slate-400">{partido.estadio}</p>}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="titulo-goleadores">
            <h2 id="titulo-goleadores" className="border-b border-slate-100 p-4 text-sm font-bold text-slate-800">Goleadores</h2>
            {goleadores.length === 0 ? (
              <p className="p-5 text-center text-sm text-slate-500">La fuente no informa goleadores de esta competición.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase text-slate-400">
                  <tr><th className="px-3 py-2.5 text-center">#</th><th className="px-2 py-2.5">Jugador</th><th className="px-3 py-2.5 text-center">Goles</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {goleadores.map((g) => (
                    <tr key={g.jugadorId} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2.5 text-center font-bold text-slate-400">{g.posicion}</td>
                      <td className="px-2 py-2.5">
                        <Link to={`/jugadores/${g.jugadorId}`} className="font-bold text-slate-900 hover:text-rnfc-red">{g.jugador}</Link>
                        <p className="text-[10px] text-slate-400">{g.club}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center text-sm font-black text-red-600">{g.goles}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <p className="text-xs text-slate-400">
            Datos del registro RNFC, cargados desde Wikipedia (CC BY-SA 4.0).
          </p>
        </aside>
      </div>
    </main>
  );
}
