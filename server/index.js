/**
 * @fileoverview Archivo principal de entrada del servidor backend (Express).
 * Configura middlewares de seguridad, CORS, parsers, rutas principales y manejo de errores.
 */

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { PORT } from './config.js';
import { CLIENT_URL } from './src/config/env.js';
import { errorHandler, notFound } from './src/middlewares/errorHandler.js';
import indexRoutes from './src/routes/index.routes.js';

/** Instancia principal de la aplicación Express. */
const app = express();

// ==========================================
// CONFIGURACIÓN DE MIDDLEWARES
// ==========================================

app.use(cors({
    /**
     * Valida el origen de las peticiones entrantes permitiendo localhost en desarrollo
     * y la URL del cliente configurada en producción.
     * @param {string} origin - Origen de la petición HTTP.
     * @param {function} callback - Función de devolución de llamada para permitir o rechazar.
     */
    origin(origin, callback) {
        const esOrigenLocal = (() => {
            if (process.env.NODE_ENV === 'production' || !origin) return false;
            try {
                const url = new URL(origin);
                return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
            } catch {
                return false;
            }
        })();
        callback(null, !origin || origin === CLIENT_URL || esOrigenLocal);
    },
    credentials: true,
}));

/** Parser para solicitudes JSON con límite de tamaño de 100kb. */
app.use(express.json({ limit: '100kb' }));

/** Middleware de registro de peticiones HTTP en consola (formato dev). */
app.use(morgan('dev'));

/** Middleware para analizar cookies en las solicitudes HTTP. */
app.use(cookieParser());

// ==========================================
// RUTAS DE LA API
// ==========================================

/** Enrutador principal montado bajo el prefijo /api. */
app.use('/api', indexRoutes);

// ==========================================
// MANEJO DE ERRORES Y ARRANQUE DEL SERVIDOR
// ==========================================

/** Middleware para rutas no encontradas (404). */
app.use(notFound);

/** Middleware global para captura y manejo de errores. */
app.use(errorHandler);

/** Inicia el servidor HTTP en el puerto especificado. */
app.listen(PORT, () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
});
