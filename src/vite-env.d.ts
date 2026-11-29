/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Slug de la liga en ESPN (ej. chi.1 = Primera División de Chile)
  readonly VITE_ESPN_LIGA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
