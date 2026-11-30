import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerPerfilJugador } from '../services/backend';
import type { PerfilCompleto } from '../services/backend';
import { rutaCompeticion } from '../services/estadisticas';
import { calcularEdad } from '../utils/jugadores';

function formatearFecha(fecha: string): string {
  return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
}

function anios(desde: number | null, hasta: number | null, actual: boolean): string {
  if (desde == null) return '';
  if (actual) return `${desde} - act.`;
  return hasta != null && hasta !== desde ? `${desde} - ${hasta}` : String(desde);
}

export default function PaginaPerfilJugador() {
  const { id } = useParams();
  const [datos, setDatos] = useState<PerfilCompleto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  // Fotos que no cargaron (pueden haberse borrado de Commons después del scraping)
  const [fotoFallida, setFotoFallida] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      setCargando(true);
      try {
        const resultado = await obtenerPerfilJugador(Number(id));
        if (!activo) return;
        setDatos(resultado);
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
    return <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 text-center text-slate-500">Cargando perfil...</main>;
  }

  if (error || !datos) {
    const noExiste = error === 'El recurso solicitado no existe.';
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="font-semibold text-red-700">{noExiste ? 'Este jugador no está en el registro.' : error}</p>
          {noExiste ? (
            <Link to="/jugadores" className="mt-4 inline-block font-semibold text-rnfc-red hover:underline">Ver jugadores</Link>
          ) : (
            <button
              type="button"
              onClick={() => setIntento((actual) => actual + 1)}
              className="mt-4 rounded-full bg-rnfc-red px-5 py-2 text-sm font-semibold text-white hover:bg-rnfc-red-dark"
            >
              Reintentar
            </button>
          )}
        </div>
      </main>
    );
  }

  const { jugador, club, perfil, trayectoria, competiciones, goles, altura, segundoNombre, segundoApellido } = datos;
  const nombre = `${jugador.nombre} ${jugador.apellido}`;
  const urlFoto = perfil?.fotoMiniaturaUrl ?? perfil?.fotoUrl ?? null;
  const hayFoto = Boolean(urlFoto) && fotoFallida !== urlFoto;
  const nombreCompleto =
    perfil?.nombreCompleto ??
    [jugador.nombre, segundoNombre, jugador.apellido, segundoApellido].filter(Boolean).join(' ');

  const ficha: [string, string | null][] = [
    ['Nombre completo', nombreCompleto !== nombre ? nombreCompleto : null],
    ['Apodo', perfil?.apodo ?? null],
    [
      'Nacimiento',
      jugador.fechaNacimiento
        ? `${formatearFecha(jugador.fechaNacimiento)} (${calcularEdad(jugador.fechaNacimiento)} años)`
        : null,
    ],
    ['Lugar de nacimiento', perfil?.lugarNacimiento ?? null],
    ['Nacionalidad', jugador.nacionalidad],
    ['Posición', perfil?.posicionDetalle ?? jugador.posicion],
    ['Dorsal', jugador.dorsal > 0 ? String(jugador.dorsal) : null],
    ['Altura', altura ? `${altura.toFixed(2).replace('.', ',')} m` : null],
    ['Peso', perfil?.pesoKg ? `${perfil.pesoKg} kg` : null],
    ['Pie dominante', jugador.pieDominante ?? null],
    ['Debut', perfil?.debut ?? null],
    ['Goles en clubes', perfil?.golesEnClubes != null ? String(perfil.golesEnClubes) : null],
  ];

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/jugadores" className="text-sm font-semibold text-rnfc-red hover:underline">← Volver a jugadores</Link>

      <section className="grid gap-6 md:grid-cols-[280px_1fr]">
        <figure className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          {hayFoto && urlFoto ? (
            <img
              src={urlFoto}
              alt={`Foto de ${nombre}`}
              onError={() => setFotoFallida(urlFoto)}
              className="aspect-[3/4] w-full object-cover object-top"
            />
          ) : (
            <div className="flex aspect-[3/4] w-full items-center justify-center bg-linear-to-br from-rnfc-blue to-rnfc-navy">
              <span className="font-display text-7xl text-white/80">
                {jugador.nombre[0]}{jugador.apellido[0]}
              </span>
            </div>
          )}
          {hayFoto && perfil?.fotoUrl && (
            // La licencia de la foto exige mostrar autor y licencia junto a la imagen
            <figcaption className="p-3 text-[11px] leading-relaxed text-slate-500">
              Foto: {perfil.fotoAutor ?? 'autor desconocido'}
              {perfil.fotoLicencia && (
                <>
                  {' · '}
                  {perfil.fotoUrlLicencia ? (
                    <a href={perfil.fotoUrlLicencia} target="_blank" rel="noreferrer" className="underline">{perfil.fotoLicencia}</a>
                  ) : (
                    perfil.fotoLicencia
                  )}
                </>
              )}
              {perfil.fotoPagina && (
                <>
                  {' · '}
                  <a href={perfil.fotoPagina} target="_blank" rel="noreferrer" className="underline">Wikimedia Commons</a>
                </>
              )}
            </figcaption>
          )}
        </figure>

        <div className="space-y-5">
          <header>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-rnfc-red">{jugador.posicion}</p>
            <h1 className="mt-1 font-display text-4xl uppercase leading-tight tracking-wide text-rnfc-blue sm:text-5xl">{nombre}</h1>
            {club && (
              <Link to={`/clubs/${club.id}`} className="mt-1 inline-block font-semibold text-slate-600 hover:text-rnfc-red">
                {club.nombre}
              </Link>
            )}
          </header>

          <dl className="grid gap-3 sm:grid-cols-2">
            {ficha
              .filter(([, valor]) => valor)
              .map(([etiqueta, valor]) => (
                <div key={etiqueta} className="rounded-xl border border-slate-200 bg-white p-3">
                  <dt className="text-xs text-slate-500">{etiqueta}</dt>
                  <dd className="mt-1 font-bold text-slate-800">{valor}</dd>
                </div>
              ))}
          </dl>

          {competiciones.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Competiciones">
              {competiciones.map((c) => (
                <Link
                  key={c.id}
                  to={rutaCompeticion(c.id)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:border-rnfc-red hover:text-rnfc-red"
                >
                  {c.nombre}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {perfil?.resumen && (
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Resumen</h2>
          <p className="mt-2 leading-relaxed text-slate-600">{perfil.resumen}</p>
          {perfil.wikipediaUrl && (
            <p className="mt-3 text-xs text-slate-400">
              Texto de{' '}
              <a href={perfil.wikipediaUrl} target="_blank" rel="noreferrer" className="underline">Wikipedia</a>
              {perfil.licencia ? ` (${perfil.licencia})` : ''}
            </p>
          )}
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {goles.length > 0 && (
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Goles en la temporada</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {goles.map((g) => (
                <li key={g.competicion} className="flex justify-between py-2">
                  <span className="text-slate-600">{g.competicion}</span>
                  <span className="font-bold text-slate-900">
                    {g.goles} {g.goles === 1 ? 'gol' : 'goles'}
                    {g.partidos != null && <span className="font-normal text-slate-400"> en {g.partidos} partidos</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {trayectoria.length > 0 && (
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Trayectoria</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {trayectoria.map((paso) => (
                <li key={paso.idTrayectoria} className="flex items-center justify-between gap-3 border-l-2 border-rnfc-red/40 pl-3">
                  <span className="font-semibold text-slate-800">
                    {paso.club}
                    {paso.prestamo && (
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Préstamo</span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">{anios(paso.anioDesde, paso.anioHasta, paso.actual)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </main>
  );
}
