interface Props {
  paginaActual: number; // empieza en 1
  totalElementos: number;
  porPagina: number;
  onCambiar: (pagina: number) => void;
  etiqueta?: string; // nombre de los elementos, ej. "jugadores"
}

// Números de página a mostrar: siempre la primera, la última y las vecinas de la actual.
// Los saltos se marcan con null (se dibujan como "…")
function paginasVisibles(actual: number, total: number): (number | null)[] {
  const paginas: (number | null)[] = [];
  for (let pagina = 1; pagina <= total; pagina += 1) {
    const esVisible = pagina === 1 || pagina === total || Math.abs(pagina - actual) <= 1;
    if (esVisible) paginas.push(pagina);
    else if (paginas.at(-1) !== null) paginas.push(null);
  }
  return paginas;
}

const ESTILO_BOTON =
  'flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40';

// Controles de paginación reutilizables: el estado de la página lo guarda quien lo usa
export default function Paginador({ paginaActual, totalElementos, porPagina, onCambiar, etiqueta = 'elementos' }: Props) {
  const totalPaginas = Math.max(1, Math.ceil(totalElementos / porPagina));
  const desde = totalElementos === 0 ? 0 : (paginaActual - 1) * porPagina + 1;
  const hasta = Math.min(paginaActual * porPagina, totalElementos);

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row"
    >
      <p className="text-xs text-slate-500" aria-live="polite">
        Mostrando <strong className="text-slate-800">{desde}–{hasta}</strong> de {totalElementos} {etiqueta}
      </p>

      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onCambiar(paginaActual - 1)}
            disabled={paginaActual === 1}
            aria-label="Página anterior"
            className={`${ESTILO_BOTON} text-slate-600 hover:bg-slate-100`}
          >
            ‹
          </button>

          {paginasVisibles(paginaActual, totalPaginas).map((pagina, indice) =>
            pagina === null ? (
              <span key={`salto-${indice}`} className="px-1 text-slate-400" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={pagina}
                type="button"
                onClick={() => onCambiar(pagina)}
                aria-current={pagina === paginaActual ? 'page' : undefined}
                aria-label={`Página ${pagina}`}
                className={`${ESTILO_BOTON} ${
                  pagina === paginaActual ? 'bg-rnfc-red text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {pagina}
              </button>
            ),
          )}

          <button
            type="button"
            onClick={() => onCambiar(paginaActual + 1)}
            disabled={paginaActual === totalPaginas}
            aria-label="Página siguiente"
            className={`${ESTILO_BOTON} text-slate-600 hover:bg-slate-100`}
          >
            ›
          </button>
        </div>
      )}
    </nav>
  );
}
