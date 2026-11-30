import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { fechaIsoBackend } from '../services/backend';
import {
  SESION_BACKEND_VENCIDA,
  eliminarJugador,
  guardarFicha,
  guardarPerfil,
  obtenerMisJugadores,
  obtenerOpcionesJugador,
  obtenerPerfilEditable,
} from '../services/gestorJugadores';
import type { DatosPerfil, FichaJugador, OpcionesJugador } from '../services/gestorJugadores';
import { iniciarSesionBackend, tokenBackend } from '../services/sesionBackend';
import type { JugadorApi, PerfilApi } from '../types/Backend';

interface Props {
  correo: string; // cuenta del gestor, para volver a conectarse al backend
}

// Todos los campos del formulario se editan como texto y se convierten al guardar
const CAMPOS = [
  'pNombre', 'sNombre', 'pApellido', 'sApellido', 'fechaNac', 'idNacionalidad', 'idClubActual',
  'idPosicion', 'idPie', 'dorsal', 'alturaM',
  'nombreCompleto', 'apodo', 'lugarNacimiento', 'pesoKg', 'posicionDetalle', 'debut', 'golesEnClubes', 'resumen',
  'fotoUrl', 'fotoAutor', 'fotoLicencia', 'fotoUrlLicencia',
] as const;
type Campo = (typeof CAMPOS)[number];
type Valores = Record<Campo, string>;

interface FilaTrayectoria {
  clave: number;
  club: string;
  desde: string;
  hasta: string;
  actual: boolean;
  prestamo: boolean;
}

const MAX_TRAYECTORIA = 40;
const PATRON_URL = 'https?://\\S+';
const LICENCIAS = ['CC BY 4.0', 'CC BY-SA 4.0', 'CC BY 3.0', 'CC BY-SA 3.0', 'CC0', 'Dominio público'];
const ANIO_ACTUAL = new Date().getFullYear();

const CLASES_CONTROL =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-rnfc-red focus:bg-white focus:ring-4 focus:ring-rnfc-red/10 disabled:cursor-not-allowed disabled:opacity-60';
const CLASES_ETIQUETA = 'mb-2 block text-[0.72rem] font-bold uppercase tracking-[0.14em] text-slate-500';

let ultimaClave = 0;
function nuevaFila(datos: Partial<Omit<FilaTrayectoria, 'clave'>> = {}): FilaTrayectoria {
  ultimaClave += 1;
  return { clave: ultimaClave, club: '', desde: '', hasta: '', actual: false, prestamo: false, ...datos };
}

function valoresNuevos(opciones: OpcionesJugador | null): Valores {
  const valores = Object.fromEntries(CAMPOS.map((campo) => [campo, ''])) as Valores;
  // Por defecto, chilena y derecho; club y posición hay que elegirlos
  const chilena = opciones?.nacionalidades.find((n) => n.nombre === 'Chilena');
  valores.idNacionalidad = String(chilena?.id ?? opciones?.nacionalidades[0]?.id ?? '');
  valores.idPie = String(opciones?.pies[0]?.id ?? '');
  return valores;
}

const texto = (valor: string | number | null | undefined): string => (valor == null ? '' : String(valor));
const textoONull = (valor: string): string | null => valor.trim() || null;
const numeroONull = (valor: string): number | null => (valor.trim() === '' ? null : Number(valor));

function aValores(jugador: JugadorApi, perfil: PerfilApi['perfil'] | null): Valores {
  return {
    pNombre: jugador.pNombre,
    sNombre: texto(jugador.sNombre),
    pApellido: jugador.pApellido,
    sApellido: texto(jugador.sApellido),
    fechaNac: fechaIsoBackend(jugador.fechaNac) ?? '',
    idNacionalidad: String(jugador.idNacionalidad),
    idClubActual: String(jugador.idClubActual),
    idPosicion: texto(jugador.posicionJugador?.idPosicionJugador),
    idPie: texto(jugador.pieDominante?.idPieDominante),
    dorsal: texto(jugador.dorsal),
    alturaM: jugador.alturaM ? String(jugador.alturaM) : '',
    nombreCompleto: texto(perfil?.nombreCompleto),
    apodo: texto(perfil?.apodo),
    lugarNacimiento: texto(perfil?.lugarNacimiento),
    pesoKg: texto(perfil?.pesoKg),
    posicionDetalle: texto(perfil?.posicionDetalle),
    debut: texto(perfil?.debut),
    golesEnClubes: texto(perfil?.golesEnClubes),
    resumen: texto(perfil?.resumen),
    fotoUrl: texto(perfil?.fotoUrl),
    fotoAutor: texto(perfil?.fotoAutor),
    fotoLicencia: texto(perfil?.fotoLicencia),
    fotoUrlLicencia: texto(perfil?.fotoUrlLicencia),
  };
}

function aFicha(valores: Valores): FichaJugador {
  return {
    pNombre: valores.pNombre.trim(),
    sNombre: valores.sNombre.trim(),
    pApellido: valores.pApellido.trim(),
    sApellido: valores.sApellido.trim(),
    // "2001-03-14" -> "14-03-2001", el formato del backend
    fechaNac: valores.fechaNac ? valores.fechaNac.split('-').reverse().join('-') : null,
    idNacionalidad: Number(valores.idNacionalidad),
    idClubActual: Number(valores.idClubActual),
    alturaM: numeroONull(valores.alturaM),
    dorsal: numeroONull(valores.dorsal),
    pieDominante: { idPieDominante: Number(valores.idPie) },
    posicionJugador: { idPosicionJugador: Number(valores.idPosicion) },
  };
}

function aPerfil(valores: Valores, filas: FilaTrayectoria[]): DatosPerfil {
  return {
    nombreCompleto: textoONull(valores.nombreCompleto),
    apodo: textoONull(valores.apodo),
    lugarNacimiento: textoONull(valores.lugarNacimiento),
    pesoKg: numeroONull(valores.pesoKg),
    posicionDetalle: textoONull(valores.posicionDetalle),
    debut: textoONull(valores.debut),
    golesEnClubes: numeroONull(valores.golesEnClubes),
    resumen: textoONull(valores.resumen),
    fotoUrl: textoONull(valores.fotoUrl),
    fotoAutor: textoONull(valores.fotoAutor),
    fotoLicencia: textoONull(valores.fotoLicencia),
    fotoUrlLicencia: textoONull(valores.fotoUrlLicencia),
    trayectoria: filas.map((fila) => ({
      club: fila.club.trim(),
      anioDesde: numeroONull(fila.desde),
      anioHasta: fila.actual ? null : numeroONull(fila.hasta),
      actual: fila.actual,
      prestamo: fila.prestamo,
    })),
  };
}

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}

function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-slate-100 pt-6 first:border-t-0 first:pt-0">
      <legend className="font-display text-xl uppercase tracking-wide text-slate-900">{titulo}</legend>
      {descripcion && <p className="mt-1 text-sm text-slate-500">{descripcion}</p>}
      <div className="mt-4 grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function GestionJugadoresGestor({ correo }: Props) {
  const id = useId();
  const tarjetaFormulario = useRef<HTMLDivElement>(null);
  const [conectado, setConectado] = useState(() => tokenBackend() !== null);
  const [opciones, setOpciones] = useState<OpcionesJugador | null>(null);
  const [jugadores, setJugadores] = useState<JugadorApi[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState<{ texto: string; idJugador: number } | null>(null);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [valores, setValores] = useState<Valores>(() => valoresNuevos(null));
  const [trayectoria, setTrayectoria] = useState<FilaTrayectoria[]>([]);
  const [fotoFallida, setFotoFallida] = useState('');
  const [passConexion, setPassConexion] = useState('');
  const [errorConexion, setErrorConexion] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // Sin conexión con el backend se muestra el formulario para conectarse
    if (!conectado) return;
    let activo = true;

    async function cargar(): Promise<void> {
      setCargando(true);
      try {
        const [listaOpciones, misJugadores] = await Promise.all([obtenerOpcionesJugador(), obtenerMisJugadores()]);
        if (!activo) return;
        setOpciones(listaOpciones);
        setJugadores(misJugadores);
        // Con las listas ya cargadas, el formulario nuevo toma sus valores por defecto
        setValores((actuales) =>
          actuales.idNacionalidad || actuales.idPie ? actuales : valoresNuevos(listaOpciones),
        );
      } catch (e: unknown) {
        if (!activo) return;
        if (mensajeError(e) === SESION_BACKEND_VENCIDA) setConectado(false);
        else setError(mensajeError(e));
      } finally {
        if (activo) setCargando(false);
      }
    }

    void cargar();
    return () => {
      activo = false;
    };
  }, [conectado, version]);

  const bloqueado = procesando || cargando || !opciones || !conectado;
  const nombreDe = (lista: { id: number; nombre: string }[] | undefined, idBuscado: number) =>
    lista?.find((opcion) => opcion.id === idBuscado)?.nombre;

  function cambiar(campo: Campo, valor: string): void {
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
  }

  function cambiarFila(clave: number, cambios: Partial<FilaTrayectoria>): void {
    setTrayectoria((filas) => filas.map((fila) => (fila.clave === clave ? { ...fila, ...cambios } : fila)));
  }

  // Entrada de texto o número enlazada a un campo
  function entrada(campo: Campo, atributos: InputHTMLAttributes<HTMLInputElement> = {}) {
    return (
      <input
        id={`${id}-${campo}`}
        name={campo}
        value={valores[campo]}
        onChange={(evento) => cambiar(campo, evento.target.value)}
        disabled={bloqueado}
        className={CLASES_CONTROL}
        {...atributos}
      />
    );
  }

  function etiqueta(campo: Campo, textoEtiqueta: string, requerido = false) {
    return (
      <label htmlFor={`${id}-${campo}`} className={CLASES_ETIQUETA}>
        {textoEtiqueta}
        {requerido && <span className="ml-1 text-rnfc-red">*</span>}
      </label>
    );
  }

  function seleccion(campo: Campo, lista: { id: number; nombre: string }[] | undefined, vacio?: string) {
    return (
      <select
        id={`${id}-${campo}`}
        name={campo}
        value={valores[campo]}
        onChange={(evento) => cambiar(campo, evento.target.value)}
        disabled={bloqueado}
        required
        className={CLASES_CONTROL}
      >
        {vacio && <option value="">{vacio}</option>}
        {lista?.map((opcion) => (
          <option key={opcion.id} value={opcion.id}>
            {opcion.nombre}
          </option>
        ))}
      </select>
    );
  }

  function limpiarFormulario(): void {
    setEditandoId(null);
    setValores(valoresNuevos(opciones));
    setTrayectoria([]);
    setFotoFallida('');
  }

  async function editar(jugador: JugadorApi): Promise<void> {
    setProcesando(true);
    setError('');
    setExito(null);
    try {
      const perfil = await obtenerPerfilEditable(jugador.idJugador);
      setEditandoId(jugador.idJugador);
      setValores(aValores(jugador, perfil?.perfil ?? null));
      setTrayectoria(
        (perfil?.trayectoria ?? []).map((paso) =>
          nuevaFila({
            club: paso.club,
            desde: texto(paso.anioDesde),
            hasta: texto(paso.anioHasta),
            actual: paso.actual,
            prestamo: paso.prestamo,
          }),
        ),
      );
      setFotoFallida('');
      tarjetaFormulario.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e: unknown) {
      setError(mensajeError(e));
    } finally {
      setProcesando(false);
    }
  }

  async function guardar(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault();
    const form = evento.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const rangoInvalido = trayectoria.find(
      (fila) => !fila.actual && fila.desde && fila.hasta && Number(fila.hasta) < Number(fila.desde),
    );
    if (rangoInvalido) {
      setError(`En la trayectoria, ${rangoInvalido.club || 'un club'} termina antes de empezar.`);
      return;
    }
    if (bloqueado) return;

    const original = editandoId;
    let idJugador = original;
    setProcesando(true);
    setError('');
    setExito(null);
    try {
      idJugador = await guardarFicha(original, aFicha(valores));
      // Si el perfil falla, el siguiente intento edita este jugador en vez de crear otro
      setEditandoId(idJugador);
      await guardarPerfil(idJugador, aPerfil(valores, trayectoria));
      setExito({
        texto: original === null ? 'Jugador creado con su perfil.' : 'Cambios guardados.',
        idJugador,
      });
      limpiarFormulario();
      setVersion((actual) => actual + 1);
    } catch (e: unknown) {
      const mensaje = mensajeError(e);
      if (mensaje === SESION_BACKEND_VENCIDA) setConectado(false);
      if (original === null && idJugador !== null) {
        setError(`El jugador quedó creado, pero no se guardó su perfil: ${mensaje} Corrige los datos y guarda de nuevo.`);
        setVersion((actual) => actual + 1);
      } else {
        setError(mensaje);
      }
    } finally {
      setProcesando(false);
    }
  }

  async function borrar(jugador: JugadorApi): Promise<void> {
    if (!window.confirm(`¿Eliminar a ${jugador.pNombre} ${jugador.pApellido}? También se borran su perfil y trayectoria.`)) {
      return;
    }
    setProcesando(true);
    setError('');
    setExito(null);
    try {
      await eliminarJugador(jugador.idJugador);
      if (editandoId === jugador.idJugador) limpiarFormulario();
      setVersion((actual) => actual + 1);
    } catch (e: unknown) {
      if (mensajeError(e) === SESION_BACKEND_VENCIDA) setConectado(false);
      setError(mensajeError(e));
    } finally {
      setProcesando(false);
    }
  }

  async function conectar(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault();
    setProcesando(true);
    setErrorConexion('');
    const ok = await iniciarSesionBackend(correo, passConexion);
    setProcesando(false);
    setPassConexion('');
    if (ok) {
      setError('');
      setConectado(true);
    } else {
      setErrorConexion(
        'No se pudo conectar. Revisa la contraseña; si tu cuenta se creó desde la app, todavía no existe en el servidor de jugadores.',
      );
    }
  }

  const urlFoto = /^https?:\/\/\S+$/.test(valores.fotoUrl.trim()) ? valores.fotoUrl.trim() : '';

  return (
    <div className="space-y-6">
      <header className="rounded-3xl bg-linear-to-r from-rnfc-blue to-rnfc-red-dark p-6 text-white shadow-lg sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/60">Gestión deportiva</p>
        <h2 className="mt-2 font-display text-4xl uppercase tracking-wide">Mis jugadores</h2>
        <p className="mt-2 max-w-2xl text-sm text-white/70">
          Crea jugadores con su ficha y su perfil completo: datos personales, foto, resumen y trayectoria. Aparecen en el
          registro y en su página de perfil.
        </p>
        {conectado && (
          <div className="mt-5 inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold">
            {jugadores.length} {jugadores.length === 1 ? 'jugador registrado' : 'jugadores registrados'}
          </div>
        )}
      </header>

      {!conectado && (
        <form
          onSubmit={(evento) => void conectar(evento)}
          className="rounded-3xl border border-amber-200 bg-amber-50 p-6 sm:p-8"
        >
          <h3 className="font-display text-2xl uppercase tracking-wide text-amber-900">Conectar con el servidor</h3>
          <p className="mt-2 text-sm text-amber-900/80">
            Para crear y editar jugadores hay que conectarse al servidor con tu cuenta ({correo}). La conexión dura una
            hora; confirma tu contraseña para seguir.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor={`${id}-conexion`} className={CLASES_ETIQUETA}>
                Contraseña
              </label>
              <input
                id={`${id}-conexion`}
                type="password"
                autoComplete="current-password"
                required
                value={passConexion}
                onChange={(evento) => setPassConexion(evento.target.value)}
                disabled={procesando}
                className={CLASES_CONTROL}
              />
            </div>
            <button
              type="submit"
              disabled={procesando}
              className="rounded-xl bg-rnfc-blue px-6 py-3 text-sm font-bold text-white transition hover:bg-rnfc-red-dark disabled:opacity-60"
            >
              {procesando ? 'Conectando...' : 'Conectar'}
            </button>
          </div>
          {errorConexion && (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
              {errorConexion}
            </p>
          )}
        </form>
      )}

      {conectado && (
        <div ref={tarjetaFormulario} className="scroll-mt-28 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="h-8 w-1.5 rounded-full bg-linear-to-b from-rnfc-red to-rnfc-red-dark" />
            <h2 className="font-display text-3xl leading-none tracking-wide text-slate-900">
              {editandoId === null ? 'Registrar jugador' : 'Editar jugador'}
            </h2>
          </div>

          {error && (
            <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {exito && (
            <div
              role="status"
              className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            >
              <span>{exito.texto}</span>
              <Link to={`/jugadores/${exito.idJugador}`} className="font-bold underline">
                Ver perfil →
              </Link>
            </div>
          )}

          <form onSubmit={(evento) => void guardar(evento)} className="space-y-6">
            <Seccion titulo="Ficha" descripcion="Datos del registro. Los marcados con * son obligatorios.">
              <div>
                {etiqueta('pNombre', 'Nombre', true)}
                {entrada('pNombre', { required: true, maxLength: 100, autoComplete: 'off' })}
              </div>
              <div>
                {etiqueta('sNombre', 'Segundo nombre')}
                {entrada('sNombre', { maxLength: 100, autoComplete: 'off' })}
              </div>
              <div>
                {etiqueta('pApellido', 'Apellido', true)}
                {entrada('pApellido', { required: true, maxLength: 100, autoComplete: 'off' })}
              </div>
              <div>
                {etiqueta('sApellido', 'Segundo apellido')}
                {entrada('sApellido', { maxLength: 100, autoComplete: 'off' })}
              </div>
              <div>
                {etiqueta('fechaNac', 'Fecha de nacimiento', true)}
                {entrada('fechaNac', { type: 'date', required: true, min: '1950-01-01', max: `${ANIO_ACTUAL - 10}-12-31` })}
              </div>
              <div>
                {etiqueta('idNacionalidad', 'Nacionalidad', true)}
                {seleccion('idNacionalidad', opciones?.nacionalidades)}
              </div>
              <div>
                {etiqueta('idClubActual', 'Club', true)}
                {seleccion('idClubActual', opciones?.clubes, 'Elige un club')}
              </div>
              <div>
                {etiqueta('idPosicion', 'Posición', true)}
                {seleccion('idPosicion', opciones?.posiciones, 'Elige una posición')}
              </div>
              <div>
                {etiqueta('idPie', 'Pie dominante', true)}
                {seleccion('idPie', opciones?.pies)}
              </div>
              <div>
                {etiqueta('dorsal', 'Dorsal')}
                {entrada('dorsal', { type: 'number', min: 1, max: 99, step: 1 })}
              </div>
              <div>
                {etiqueta('alturaM', 'Altura (m)')}
                {entrada('alturaM', { type: 'number', min: 1.4, max: 2.2, step: 0.01, placeholder: '1,78' })}
              </div>
            </Seccion>

            <Seccion titulo="Perfil" descripcion="Se muestran en la página del jugador.">
              <div>
                {etiqueta('nombreCompleto', 'Nombre completo')}
                {entrada('nombreCompleto', { maxLength: 200, placeholder: 'Si es distinto de nombre y apellidos' })}
              </div>
              <div>
                {etiqueta('apodo', 'Apodo')}
                {entrada('apodo', { maxLength: 100 })}
              </div>
              <div>
                {etiqueta('lugarNacimiento', 'Lugar de nacimiento')}
                {entrada('lugarNacimiento', { maxLength: 200, placeholder: 'Talca, Chile' })}
              </div>
              <div>
                {etiqueta('posicionDetalle', 'Posición detallada')}
                {entrada('posicionDetalle', { maxLength: 100, placeholder: 'Lateral izquierdo' })}
              </div>
              <div>
                {etiqueta('pesoKg', 'Peso (kg)')}
                {entrada('pesoKg', { type: 'number', min: 30, max: 150, step: 1 })}
              </div>
              <div>
                {etiqueta('golesEnClubes', 'Goles en clubes')}
                {entrada('golesEnClubes', { type: 'number', min: 0, max: 2000, step: 1 })}
              </div>
              <div className="sm:col-span-full">
                {etiqueta('debut', 'Debut')}
                {entrada('debut', { maxLength: 200, placeholder: '2019, Rangers vs. Colo-Colo' })}
              </div>
              <div className="sm:col-span-full">
                {etiqueta('resumen', 'Resumen')}
                <textarea
                  id={`${id}-resumen`}
                  name="resumen"
                  value={valores.resumen}
                  onChange={(evento) => cambiar('resumen', evento.target.value)}
                  disabled={bloqueado}
                  maxLength={2000}
                  rows={4}
                  className={`${CLASES_CONTROL} min-h-28 resize-y`}
                />
                <p className="mt-1 text-right text-xs text-slate-400">{valores.resumen.length}/2000</p>
              </div>
            </Seccion>

            <Seccion
              titulo="Foto"
              descripcion="Enlace a una imagen publicada. Si su licencia lo pide, indica autor y licencia: se muestran junto a la foto."
            >
              <div className="sm:col-span-full flex gap-4">
                <div className="flex-1">
                  {etiqueta('fotoUrl', 'URL de la foto')}
                  {entrada('fotoUrl', { type: 'url', pattern: PATRON_URL, maxLength: 1000, placeholder: 'https://...' })}
                </div>
                {urlFoto && fotoFallida !== urlFoto && (
                  <img
                    src={urlFoto}
                    alt="Vista previa de la foto"
                    onError={() => setFotoFallida(urlFoto)}
                    className="h-24 w-20 shrink-0 rounded-lg object-cover object-top ring-1 ring-slate-200"
                  />
                )}
              </div>
              {urlFoto && fotoFallida === urlFoto && (
                <p className="sm:col-span-full -mt-3 text-xs font-semibold text-amber-700">
                  No se pudo cargar esa imagen: revisa el enlace.
                </p>
              )}
              <div>
                {etiqueta('fotoAutor', 'Autor de la foto')}
                {entrada('fotoAutor', { maxLength: 300 })}
              </div>
              <div>
                {etiqueta('fotoLicencia', 'Licencia')}
                {entrada('fotoLicencia', { maxLength: 100, list: `${id}-licencias`, placeholder: 'CC BY 4.0' })}
                <datalist id={`${id}-licencias`}>
                  {LICENCIAS.map((licencia) => (
                    <option key={licencia} value={licencia} />
                  ))}
                </datalist>
              </div>
              <div className="sm:col-span-full">
                {etiqueta('fotoUrlLicencia', 'URL de la licencia')}
                {entrada('fotoUrlLicencia', {
                  type: 'url',
                  pattern: PATRON_URL,
                  maxLength: 300,
                  placeholder: 'https://creativecommons.org/licenses/by/4.0/',
                })}
              </div>
            </Seccion>

            <fieldset className="border-t border-slate-100 pt-6">
              <legend className="font-display text-xl uppercase tracking-wide text-slate-900">Trayectoria</legend>
              <p className="mt-1 text-sm text-slate-500">Clubes en orden, del primero al actual.</p>
              {trayectoria.length > 0 && (
                <ol className="mt-4 space-y-3">
                  {trayectoria.map((fila, indice) => (
                    <li
                      key={fila.clave}
                      className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-[1fr_6rem_6rem_auto]"
                    >
                      <input
                        aria-label={`Club ${indice + 1}`}
                        value={fila.club}
                        onChange={(evento) => cambiarFila(fila.clave, { club: evento.target.value })}
                        disabled={bloqueado}
                        required
                        maxLength={150}
                        placeholder="Club"
                        className={CLASES_CONTROL}
                      />
                      <input
                        aria-label={`Desde (club ${indice + 1})`}
                        type="number"
                        min={1900}
                        max={2100}
                        value={fila.desde}
                        onChange={(evento) => cambiarFila(fila.clave, { desde: evento.target.value })}
                        disabled={bloqueado}
                        placeholder="Desde"
                        className={CLASES_CONTROL}
                      />
                      <input
                        aria-label={`Hasta (club ${indice + 1})`}
                        type="number"
                        min={1900}
                        max={2100}
                        value={fila.actual ? '' : fila.hasta}
                        onChange={(evento) => cambiarFila(fila.clave, { hasta: evento.target.value })}
                        disabled={bloqueado || fila.actual}
                        placeholder={fila.actual ? 'Actual' : 'Hasta'}
                        className={CLASES_CONTROL}
                      />
                      <div className="flex items-center gap-3 text-sm text-slate-600">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={fila.actual}
                            onChange={(evento) => cambiarFila(fila.clave, { actual: evento.target.checked, hasta: '' })}
                            disabled={bloqueado}
                          />
                          Actual
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={fila.prestamo}
                            onChange={(evento) => cambiarFila(fila.clave, { prestamo: evento.target.checked })}
                            disabled={bloqueado}
                          />
                          Préstamo
                        </label>
                        <button
                          type="button"
                          onClick={() => setTrayectoria((filas) => filas.filter((f) => f.clave !== fila.clave))}
                          disabled={bloqueado}
                          aria-label={`Quitar club ${indice + 1}`}
                          className="ml-auto rounded-lg px-2 py-1 text-lg leading-none text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <button
                type="button"
                onClick={() => setTrayectoria((filas) => [...filas, nuevaFila()])}
                disabled={bloqueado || trayectoria.length >= MAX_TRAYECTORIA}
                className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:border-rnfc-red hover:text-rnfc-red disabled:opacity-50"
              >
                + Agregar club
              </button>
            </fieldset>

            <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-6">
              <button
                type="submit"
                disabled={bloqueado}
                className="rounded-xl bg-rnfc-blue px-6 py-3 text-sm font-bold text-white transition hover:bg-rnfc-red-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {procesando ? 'Guardando...' : editandoId === null ? 'Crear jugador' : 'Guardar cambios'}
              </button>
              {editandoId !== null && (
                <button
                  type="button"
                  onClick={() => {
                    limpiarFormulario();
                    setError('');
                    setExito(null);
                  }}
                  className="text-sm font-bold text-slate-500 transition hover:text-slate-800"
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {conectado && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl uppercase tracking-wide text-slate-900">Plantel</h3>
              <p className="mt-1 text-sm text-slate-500">Solo aparecen los jugadores creados desde tu cuenta.</p>
            </div>
            <button
              type="button"
              onClick={() => setVersion((actual) => actual + 1)}
              disabled={cargando}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-rnfc-red hover:text-rnfc-red disabled:opacity-50"
            >
              Actualizar
            </button>
          </div>

          {cargando ? (
            <p className="py-10 text-center text-sm text-slate-500">Cargando jugadores...</p>
          ) : jugadores.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-slate-50 p-8 text-center text-sm text-slate-500">
              Aún no tienes jugadores registrados. Usa el formulario para crear el primero.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-slate-100">
              {jugadores.map((jugador) => (
                <li key={jugador.idJugador} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <Link
                      to={`/jugadores/${jugador.idJugador}`}
                      className="font-bold text-slate-900 hover:text-rnfc-red hover:underline"
                    >
                      {jugador.pNombre} {jugador.pApellido}
                    </Link>
                    <p className="mt-1 text-sm text-slate-500">
                      {[
                        jugador.posicionJugador?.descripcion,
                        nombreDe(opciones?.nacionalidades, jugador.idNacionalidad),
                        jugador.dorsal ? `Dorsal ${jugador.dorsal}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {nombreDe(opciones?.clubes, jugador.idClubActual) ?? 'Club no disponible'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void editar(jugador)}
                      disabled={procesando}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:border-rnfc-red hover:text-rnfc-red disabled:opacity-50"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void borrar(jugador)}
                      disabled={procesando}
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
