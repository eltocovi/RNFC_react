/// <reference types="vite/client" />

// Slugs de ESPN de cada competición (ver .env.example)
interface ImportMetaEnv {
  readonly VITE_ESPN_LIGA?: string;
  readonly VITE_ESPN_COPA_CHILE?: string;
  readonly VITE_ESPN_SUPERCOPA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
