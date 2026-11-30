// URLs base de las APIs. En desarrollo usan el proxy de Vite (vite.config.ts);
// en producción vienen de VITE_API_URL y VITE_ESPN_URL (.env.production)
export const URL_BACKEND = import.meta.env.VITE_API_URL || '/backend/api';
export const URL_ESPN = import.meta.env.VITE_ESPN_URL || '/espn';
