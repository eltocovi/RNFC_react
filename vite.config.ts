import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';   // plugin de Tailwind v4 para Vite

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // Lee el .env (también las variables sin prefijo VITE_, que no llegan al navegador)
  const env = loadEnv(mode, process.cwd(), '');
  const espnApiUrl = env.ESPN_API_URL;
  const backendApiUrl = env.BACKEND_API_URL;

  // El proxy solo existe en `npm run dev`; el build de producción no necesita estas variables
  if (command === 'serve') {
    const faltantes = [!espnApiUrl && 'ESPN_API_URL', !backendApiUrl && 'BACKEND_API_URL'].filter(Boolean);
    if (faltantes.length > 0) {
      throw new Error(`Falta(n) en el .env: ${faltantes.join(', ')}. Copia .env.example como .env.`);
    }
  }

  return {
    plugins: [
      react(),         // soporte para React (JSX, recarga en caliente)
      tailwindcss(),   // procesa las clases de Tailwind
    ],
    server: {
      port: 5173,          // puerto de la app
      strictPort: true,    // si el puerto está ocupado, avisa en vez de cambiarlo solo
      proxy: {
        // Ligas y jugadores: /espn/... se reenvía a la API de ESPN definida en el .env
        '/espn': {
          target: espnApiUrl,
          changeOrigin: true,
          rewrite: (ruta) => ruta.replace(/^\/espn/, ''),
        },
        // Backend (Spring Boot): /backend/api/jugadores -> BACKEND_API_URL/api/jugadores
        '/backend': {
          target: backendApiUrl,
          changeOrigin: true,
          rewrite: (ruta) => ruta.replace(/^\/backend/, ''),
        },
      },
    },
  };
});
