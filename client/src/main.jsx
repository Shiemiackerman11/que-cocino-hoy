/**
 * @fileoverview Punto de entrada principal del cliente React.
 * Monta el componente raíz <App /> dentro del elemento DOM 'root' con StrictMode habilitado.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
