/**
 * @fileoverview Controlador de autenticación, registro y verificación de cuentas (usuarios y administradores).
 * Gestiona la emisión de tokens JWT, cookies seguras, hashing de contraseñas y flujos de correo electrónico.
 */

import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { pool } from '../../db.js';
import { ROLES, esRol } from '../utils/roles.js';
import { HttpError } from '../utils/httpError.js';
import { conTransaccion } from '../utils/transaccion.js';
import { signToken } from '../utils/jwt.js';
import { JWT_COOKIE_NAME, JWT_COOKIE_OPTIONS, JWT_EXPIRES_IN_SEGUNDOS } from '../config/env.js';
import { generarTokenVerificacion, hashToken } from '../utils/token.js';
import { imprimirEnlaceVerificacion } from '../utils/enlaceVerificacion.js';
import { validarCorreo, validarFechaNacimiento, validarPassword, validarTexto } from '../utils/validators.js';
import { CLIENT_URL, TOKEN_VERIFICACION_HORAS, ADMIN_REGISTRATION_KEY } from '../config/env.js';

/** Hash falso utilizado para prevenir ataques de temporización (timing attacks) durante el inicio de sesión. */
const HASH_FALSO = bcrypt.hashSync('contraseña-de-relleno', 10);

// ─── Helpers internos ────────────────────────────────────────────────────────

/**
 * Valida y retorna el rol especificado.
 * @param {string} tipo - Tipo de rol ('usuario' o 'admin').
 * @returns {string} Rol validado.
 */
const rolDesdeTipo = (tipo) => {
    if (!esRol(tipo)) throw new HttpError(400, "El tipo debe ser 'usuario' o 'admin'");
    return tipo;
};

/**
 * Genera y almacena un nuevo token de verificación de correo para una cuenta.
 * @param {import('pg').PoolClient} client - Cliente de conexión de base de datos dentro de una transacción.
 * @param {string} rol - Rol de la cuenta ('usuario' o 'admin').
 * @param {number} idCuenta - ID de la cuenta.
 * @returns {Promise<string>} Token de verificación en texto plano.
 */
async function crearTokenVerificacion(client, rol, idCuenta) {
    const { id, tablaVerificacion } = ROLES[rol];
    await client.query(
        `UPDATE ${tablaVerificacion}
            SET fecha_invalidacion = now()
          WHERE ${id} = $1 AND fecha_utilizacion IS NULL AND fecha_invalidacion IS NULL`,
        [idCuenta]
    );

    const { token, tokenHash } = generarTokenVerificacion();
    await client.query(
        `INSERT INTO ${tablaVerificacion} (token_hash, fecha_expiracion, ${id})
         VALUES ($1, now() + make_interval(hours => $2), $3)`,
        [tokenHash, TOKEN_VERIFICACION_HORAS, idCuenta]
    );
    return token;
}

/**
 * Muestra en consola el enlace de verificación de correo generado.
 * @param {string} rol - Rol de la cuenta.
 * @param {Object} cuenta - Objeto de cuenta con correo.
 * @param {string} token - Token de verificación.
 */
function mostrarEnlaceVerificacion(rol, cuenta, token) {
    const enlace = `${CLIENT_URL}/verificar-correo?tipo=${rol}&token=${token}`;
    imprimirEnlaceVerificacion({ correo: cuenta.correo, enlace });
}

/**
 * Valida la clave secreta requerida para registrar administradores.
 * @param {string} clave - Clave provista en la solicitud.
 */
function verificarClaveAdmin(clave) {
    if (!ADMIN_REGISTRATION_KEY) {
        throw new HttpError(403, 'El registro de administradores está deshabilitado');
    }
    const hash = (v) => crypto.createHash('sha256').update(String(v ?? '')).digest();
    if (!crypto.timingSafeEqual(hash(clave), hash(ADMIN_REGISTRATION_KEY))) {
        throw new HttpError(403, 'Clave de registro incorrecta');
    }
}

// ─── Registro ────────────────────────────────────────────────────────────────

/**
 * Fábrica de funciones para registrar nuevos usuarios o administradores.
 * @param {string} rol - Rol a registrar ('usuario' o 'admin').
 * @returns {Function} Controlador de Express para el registro.
 */
const registrar = (rol) => async (req, res) => {
    const body = req.body ?? {};
    if (rol === 'admin') verificarClaveAdmin(body.clave_registro);

    const datos = {
        nom_pla: validarTexto(body.nom_pla, 'El nombre', { max: 100 }),
        prim_ap: validarTexto(body.prim_ap, 'El primer apellido', { max: 100 }),
        sec_ap: validarTexto(body.sec_ap, 'El segundo apellido', { max: 100, requerido: false }),
        fecha_nac: validarFechaNacimiento(body.fecha_nac),
        correo: validarCorreo(body.correo),
        password: validarPassword(body.password),
    };
    const passwordHash = await bcrypt.hash(datos.password, 10);
    const { tabla, id } = ROLES[rol];

    let resultado;
    try {
        resultado = await conTransaccion(async (client) => {
            const { rows } = await client.query(
                `INSERT INTO ${tabla} (nom_pla, prim_ap, sec_ap, fecha_nac, correo, password_hash)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING ${id} AS id, nom_pla, prim_ap, sec_ap, correo, estado_cuenta`,
                [datos.nom_pla, datos.prim_ap, datos.sec_ap, datos.fecha_nac, datos.correo, passwordHash]
            );
            const token = await crearTokenVerificacion(client, rol, rows[0].id);
            return { cuenta: rows[0], token };
        });
    } catch (error) {
        if (error.code === '23505') throw new HttpError(409, 'Ya existe una cuenta con ese correo');
        throw error;
    }

    mostrarEnlaceVerificacion(rol, resultado.cuenta, resultado.token);
    res.status(201).json({
        mensaje:
            rol === 'admin'
                ? 'Administrador registrado. Verifica tu correo para activar la cuenta.'
                : 'Cuenta creada. Verifica tu correo para activar la cuenta y poder iniciar sesión.',
        cuenta: resultado.cuenta,
    });
};

/** Controlador para registro de usuarios estándar. */
export const registrarUsuario = registrar('usuario');
/** Controlador para registro de administradores. */
export const registrarAdmin = registrar('admin');

// ─── Verificación de correo ───────────────────────────────────────────────────

/**
 * Verifica la dirección de correo electrónico mediante un token válido.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const verificarCorreo = async (req, res) => {
    const { token, tipo } = req.body ?? {};
    const rol = rolDesdeTipo(tipo);
    if (typeof token !== 'string' || !token) throw new HttpError(400, 'El token es obligatorio');
    const { tabla, id, tablaVerificacion } = ROLES[rol];

    await conTransaccion(async (client) => {
        const { rows } = await client.query(
            `SELECT id_verificacion, ${id} AS id_cuenta, fecha_expiracion,
                    fecha_utilizacion, fecha_invalidacion
               FROM ${tablaVerificacion}
              WHERE token_hash = $1
                FOR UPDATE`,
            [hashToken(token)]
        );
        const v = rows[0];
        if (!v || v.fecha_utilizacion || v.fecha_invalidacion || v.fecha_expiracion < new Date()) {
            throw new HttpError(400, 'El enlace de verificación no es válido o ha expirado');
        }

        await client.query(
            `UPDATE ${tablaVerificacion} SET fecha_utilizacion = now() WHERE id_verificacion = $1`,
            [v.id_verificacion]
        );

        if (rol === 'usuario') {
            await client.query(
                `UPDATE usuario
                    SET correo_verificado_en = COALESCE(correo_verificado_en, now()),
                        estado_cuenta = CASE WHEN estado_cuenta = 'PENDIENTE'
                                             THEN 'ACTIVO'::estado_cuenta
                                             ELSE estado_cuenta END
                  WHERE id_usuario = $1`,
                [v.id_cuenta]
            );
        } else {
            await client.query(
                `UPDATE administrador
                    SET correo_verificado_en = COALESCE(correo_verificado_en, now()),
                        estado_cuenta = CASE WHEN estado_cuenta = 'PENDIENTE'
                                             THEN 'ACTIVO'::estado_cuenta
                                             ELSE estado_cuenta END
                  WHERE id_admin = $1`,
                [v.id_cuenta]
            );
        }
    });

    res.json({
        mensaje: rol === 'usuario'
            ? 'Correo verificado. Tu cuenta está activa y ya puedes iniciar sesión.'
            : 'Correo verificado. Ya puedes iniciar sesión.',
    });
};

/**
 * Reenvía el enlace de verificación de correo si la cuenta se encuentra pendiente.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const reenviarVerificacion = async (req, res) => {
    const { correo: correoBruto, tipo } = req.body ?? {};
    const rol = rolDesdeTipo(tipo);
    const correo = validarCorreo(correoBruto);
    const { tabla, id } = ROLES[rol];

    const { rows } = await pool.query(
        `SELECT ${id} AS id, nom_pla, correo
            FROM ${tabla}
          WHERE correo = $1 AND correo_verificado_en IS NULL AND estado_cuenta = 'PENDIENTE'`,
        [correo]
    );

    if (rows[0]) {
        const token = await conTransaccion((client) => crearTokenVerificacion(client, rol, rows[0].id));
        mostrarEnlaceVerificacion(rol, rows[0], token);
    }

    res.json({ mensaje: 'Si el correo corresponde a una cuenta pendiente de verificación, recibirás un nuevo enlace.' });
};

// ─── Login ───────────────────────────────────────────────────────────────────

/**
 * Fábrica de funciones para el inicio de sesión de usuarios o administradores.
 * @param {string} rol - Rol de la cuenta ('usuario' o 'admin').
 * @returns {Function} Controlador de Express para el login.
 */
const iniciarSesion = (rol) => async (req, res) => {
    const body = req.body ?? {};
    const correo = validarCorreo(body.correo);
    if (typeof body.password !== 'string' || !body.password) {
        throw new HttpError(400, 'La contraseña es obligatoria');
    }
    const { tabla, id } = ROLES[rol];

    const { rows } = await pool.query(
        `SELECT ${id} AS id, nom_pla, prim_ap, sec_ap, correo, password_hash,
                estado_cuenta, correo_verificado_en
           FROM ${tabla}
          WHERE correo = $1`,
        [correo]
    );
    const cuenta = rows[0];

    const coincide = await bcrypt.compare(body.password, cuenta?.password_hash ?? HASH_FALSO);
    if (!cuenta || !coincide) throw new HttpError(401, 'Correo o contraseña incorrectos');

    switch (cuenta.estado_cuenta) {
        case 'PENDIENTE':
            throw new HttpError(403, 'Debes verificar tu correo antes de iniciar sesión', 'CORREO_NO_VERIFICADO');
        case 'SUSPENDIDO':
            throw new HttpError(403, 'Tu cuenta está suspendida', 'CUENTA_SUSPENDIDA');
        case 'DESACTIVADO':
            throw new HttpError(403, 'Tu cuenta está desactivada', 'CUENTA_DESACTIVADA');
    }

    const { password_hash, ...publico } = cuenta;
    const token = signToken({ sub: cuenta.id, rol });
    
    // Usamos las variables de entorno centralizadas
    res.cookie(JWT_COOKIE_NAME, token, {
        ...JWT_COOKIE_OPTIONS,
        maxAge: JWT_EXPIRES_IN_SEGUNDOS * 1000,
    });
    
    res.json({
        mensaje: 'Sesión iniciada correctamente',
        rol,
        cuenta: publico,
    });
};

/** Controlador de inicio de sesión para usuarios estándar. */
export const loginUsuario = iniciarSesion('usuario');
/** Controlador de inicio de sesión para administradores. */
export const loginAdmin = iniciarSesion('admin');

// ─── Logout ──────────────────────────────────────────────────────────────────

/**
 * Cierra la sesión del usuario eliminando la cookie JWT.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const logoutUsuario = (req, res) => {
    res.clearCookie(JWT_COOKIE_NAME, JWT_COOKIE_OPTIONS);
    res.json({ mensaje: 'Sesión cerrada' });
};

/**
 * Cierra la sesión del administrador eliminando la cookie JWT.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const logoutAdmin = (req, res) => {
    res.clearCookie(JWT_COOKIE_NAME, JWT_COOKIE_OPTIONS);
    res.json({ mensaje: 'Sesión de administrador cerrada' });
};

// ─── Verificar sesión activa ──────────────────────────────────────────────────

/**
 * Verifica si la sesión actual del usuario o administrador es válida y activa.
 * @param {string} rolEsperado - Rol requerido ('usuario' o 'admin').
 * @returns {Function} Controlador de Express para verificar la sesión.
 */
export const verificarSesion = (rolEsperado) => async (req, res) => {
    if (req.auth.rol !== rolEsperado) {
        throw new HttpError(403, 'No tienes permiso para acceder a esta sesión');
    }
    
    const { tabla, id } = ROLES[req.auth.rol];
    const { rows } = await pool.query(
        `SELECT ${id} AS id, nom_pla, prim_ap, correo, estado_cuenta
           FROM ${tabla} WHERE ${id} = $1`,
        [req.auth.id]
    );
    if (!rows[0]) throw new HttpError(404, 'Cuenta no encontrada');
    res.json({ rol: req.auth.rol, cuenta: rows[0] });
};