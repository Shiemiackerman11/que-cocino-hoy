/**
 * @fileoverview Configuración global del servidor backend.
 * Carga las variables de entorno y exporta los parámetros de configuración principal.
 */

import 'dotenv/config';

/** Puerto en el que se ejecutará el servidor HTTP (por defecto 3000). */
export const PORT = process.env.PORT || 3000;