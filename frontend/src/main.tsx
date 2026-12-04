import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Prueba de conexión solo en desarrollo: el resultado sale en la consola del
// navegador y no toca ninguna pantalla. En el build de producción, Vite
// sustituye DEV por false y elimina este bloque.
if (import.meta.env.DEV) {
  import('./services/healthService').then(({ checkDatabaseHealth }) =>
    checkDatabaseHealth()
      .then((health) => console.info('[api] Backend y base de datos OK:', health))
      .catch((error: unknown) => console.error('[api] Fallo en /health/db:', error)),
  );
}
