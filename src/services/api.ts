type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// Petición genérica a la API con mensajes de error amigables (ERS 3.3.3)
export async function peticionJson<T>(url: string, metodo: Metodo = 'GET', cuerpo?: unknown): Promise<T> {
  let res: Response;

  try {
    res = await fetch(url, {
      method: metodo,
      // Accept JSON: así Vite responde 404 a un archivo de public/ que no existe (y no el index.html)
      headers: {
        Accept: 'application/json',
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new Error('No se pudo conectar al servidor. Por favor, intente más tarde.');
  }

  if (res.status === 404) throw new Error('El recurso solicitado no existe.');
  if (res.status >= 500) throw new Error('Ha ocurrido un error interno. Por favor, intente más tarde.');
  if (!res.ok) throw new Error(`Error ${res.status} al consultar el servidor.`);

  // Algunas respuestas (ej. DELETE en el backend real) pueden venir sin cuerpo
  const texto = await res.text();
  if (!texto) return undefined as T;
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new Error('La respuesta del servidor no es válida.');
  }
}

export function obtenerJson<T>(url: string): Promise<T> {
  return peticionJson<T>(url);
}
