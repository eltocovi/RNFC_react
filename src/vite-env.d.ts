/// <reference types="vite/client" />

// Slugs de ESPN de cada competición (ver .env.example) y URLs de producción (ver .env.production.example)
interface ImportMetaEnv {
  readonly VITE_ESPN_LIGA?: string;
  readonly VITE_ESPN_COPA_CHILE?: string;
  readonly VITE_ESPN_SUPERCOPA?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_ESPN_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
