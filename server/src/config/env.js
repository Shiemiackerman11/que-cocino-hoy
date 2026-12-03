/**
 * @fileoverview Validador y exportador de variables de entorno del servidor.
 * Asegura la existencia de secretos críticos como JWT y configura parámetros de SMTP, Spoonacular y cookies.
 */

import 'dotenv/config';

/**
 * Convierte un valor a número finito positivo; si no es válido, retorna un valor por defecto.
 * @param {*} valor - Valor a convertir.
 * @param {number} porDefecto - Valor por defecto si la conversión falla.
 * @returns {number} Número resultante.
 */
const numero = (valor, porDefecto) => {
    const n = Number(valor);
    return Number.isFinite(n) && n > 0 ? n : porDefecto;
};

/** Clave secreta para la firma y verificación de tokens JWT. */
export const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
    throw new Error('Define JWT_SECRET (mínimo 16 caracteres) en el archivo .env');
}

/** Tiempo de expiración de los tokens JWT expresado en segundos. */
export const JWT_EXPIRES_IN_SEGUNDOS = numero(process.env.JWT_EXPIRES_IN_HORAS, 12) * 3600;

/** Duración de validez de los tokens de verificación de correo en horas. */
export const TOKEN_VERIFICACION_HORAS = numero(process.env.TOKEN_VERIFICACION_HORAS, 24);

/** URL base del cliente frontend permitida para CORS y redirecciones. */
export const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

/** Clave secreta requerida para el registro de administradores. */
export const ADMIN_REGISTRATION_KEY = process.env.ADMIN_REGISTRATION_KEY || '';

/** Objeto de configuración para el servidor de correo SMTP. */
export const SMTP = {
    host: process.env.SMTP_HOST,
    port: numero(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || '¿Qué cocino hoy? <no-reply@quecocinohoy.local>',
};

// Spoonacular: la clave vive solo en el servidor (.env). Si falta, el servidor arranca igual
// y las rutas de recetas responden 503 con un mensaje claro.
/** Clave de API para el servicio externo Spoonacular. */
export const SPOONACULAR_API_KEY = (process.env.SPOONACULAR_API_KEY || '').trim();

/** URL base para las peticiones a la API de Spoonacular. */
export const SPOONACULAR_BASE_URL = process.env.SPOONACULAR_BASE_URL || 'https://api.spoonacular.com';

// El plan gratuito limita cuánto tiempo se puede guardar en caché la información de Spoonacular
// (consulta los términos de tu plan antes de subir este valor).
/** Tiempo en minutos que se almacenarán en caché las respuestas de Spoonacular. */
export const SPOONACULAR_CACHE_MINUTOS = numero(process.env.SPOONACULAR_CACHE_MINUTOS, 60);

/** Nombre de la cookie utilizada para almacenar el token JWT de sesión. */
export const JWT_COOKIE_NAME = 'qch_token';

/** Opciones de configuración de seguridad para las cookies HTTP. */
export const JWT_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
};
