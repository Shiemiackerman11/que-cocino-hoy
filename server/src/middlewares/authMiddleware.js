/**
 * @fileoverview Middlewares de autenticación y autorización basados en tokens JWT y cookies HttpOnly.
 * Verifica la identidad del usuario, valora roles y asegura que las cuentas estén activas.
 */

import { pool } from '../../db.js';
import { verifyJwt } from '../utils/jwt.js';
import { ROLES, esRol } from '../utils/roles.js';
import { HttpError } from '../utils/httpError.js';
import { JWT_COOKIE_NAME } from '../config/env.js'; // Importamos el nombre centralizado

/**
 * Realiza la autenticación y verificación de la sesión a partir de cookies o headers HTTP.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @returns {Promise<Object>} Objeto con el ID y rol de la cuenta autenticada.
 * @throws {HttpError} Si el token no existe, es inválido, ha expirado o la cuenta no está activa.
 */
async function autenticar(req) {
    // 1. Leer desde cookie HttpOnly usando el nombre correcto
    let token = req.cookies?.[JWT_COOKIE_NAME];

    // 2. Fallback para pruebas con Postman/API
    if (!token) {
        const [esquema, tokenHeader] = (req.headers.authorization || '').split(' ');
        if (esquema === 'Bearer' && tokenHeader) token = tokenHeader;
    }

    if (!token) throw new HttpError(401, 'Se requiere iniciar sesión');

    const payload = verifyJwt(token);
    if (!payload || !esRol(payload.rol) || !Number.isInteger(payload.sub)) {
        throw new HttpError(401, 'Token inválido o expirado');
    }

    const { tabla, id } = ROLES[payload.rol];
    const { rows } = await pool.query(
        `SELECT estado_cuenta FROM ${tabla} WHERE ${id} = $1`,
        [payload.sub]
    );
    
    if (!rows[0] || rows[0].estado_cuenta !== 'ACTIVO') {
        throw new HttpError(403, 'Tu cuenta no está activa');
    }

    return { id: payload.sub, rol: payload.rol };
}

/**
 * Middleware obligatorio que exige un token JWT válido y una cuenta activa.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 * @param {import('express').NextFunction} next - Función next de Express.
 */
export const verifyToken = async (req, res, next) => {
    try {
        req.auth = await autenticar(req);
        next();
    } catch (error) {
        next(error);
    }
};

/**
 * Middleware opcional que intenta autenticar la sesión si existe un token, sin bloquear si no está presente.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 * @param {import('express').NextFunction} next - Función next de Express.
 */
export const authOpcional = async (req, res, next) => {
    // Verificamos si existe la cookie centralizada
    if (req.cookies?.[JWT_COOKIE_NAME]) {
        try {
            req.auth = await autenticar(req);
        } catch (error) {
            if (!(error instanceof HttpError)) throw error;
        }
    }
    next();
};

/**
 * Middleware generador para restringir el acceso a rutas según roles específicos.
 * @param {...string} roles - Lista de roles permitidos.
 * @returns {Function} Middleware de Express.
 */
export const requireRole = (...roles) => (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.rol)) {
        return next(new HttpError(403, 'No tienes permiso para realizar esta acción'));
    }
    next();
};