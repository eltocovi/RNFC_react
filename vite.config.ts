import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';   // plugin de Tailwind v4 para Vite

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Lee el .env (también las variables sin prefijo VITE_, que no llegan al navegador)
  const env = loadEnv(mode, process.cwd(), '');
  const espnApiUrl = env.ESPN_API_URL;
  const backendApiUrl = env.BACKEND_API_URL;

  if (!espnApiUrl || !backendApiUrl) {
    throw new Error('Faltan ESPN_API_URL o BACKEND_API_URL en el .env. Copia .env.example como .env.');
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
        // Todo lo que React pida a /api/... Vite lo reenvía a json-server
        '/api': {
          // 127.0.0.1 y no "localhost": en Windows "localhost" a veces apunta a IPv6 (::1)
          // y json-server escucha en IPv4, entonces no se encuentran (error ECONNREFUSED)
          target: 'http://127.0.0.1:3000',
          changeOrigin: true,
          // json-server no conoce el prefijo /api: /api/pokemon -> /pokemon
          rewrite: (ruta) => ruta.replace(/^\/api/, ''),
        },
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
