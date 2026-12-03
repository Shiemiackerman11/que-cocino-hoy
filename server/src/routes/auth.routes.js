/**
 * @fileoverview Rutas REST para la autenticación, registro, verificación de correo y gestión de sesiones.
 */

import express from 'express';
import {
    registrarUsuario, registrarAdmin,
    loginUsuario, loginAdmin,
    verificarCorreo, reenviarVerificacion,
    logoutUsuario, logoutAdmin,
    verificarSesion,
} from '../controllers/auth.controller.js';
import { verifyToken, requireRole } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Registro
/** POST /api/auth/registro - Registra un nuevo usuario estándar. */
router.post('/registro', registrarUsuario);

/** POST /api/auth/admin/registro - Registra un nuevo administrador mediante clave secreta. */
router.post('/admin/registro', registrarAdmin);

// Login
/** POST /api/auth/login - Inicia sesión para usuarios. */
router.post('/login', loginUsuario);

/** POST /api/auth/admin/login - Inicia sesión para administradores. */
router.post('/admin/login', loginAdmin);

// Logout
/** POST /api/auth/logout - Cierra sesión de usuario. */
router.post('/logout', logoutUsuario);

/** POST /api/auth/admin/logout - Cierra sesión de administrador. */
router.post('/admin/logout', logoutAdmin);

// Verificar sesión activa
/** GET /api/auth/sesion - Verifica la sesión activa del usuario. */
router.get('/sesion', verifyToken, verificarSesion('usuario'));

/** GET /api/auth/admin/sesion - Verifica la sesión activa del administrador. */
router.get('/admin/sesion', verifyToken, requireRole('admin'), verificarSesion('admin'));

// Verificación de correo
/** POST /api/auth/verificar-correo - Valida el token de verificación de correo. */
router.post('/verificar-correo', verificarCorreo);

/** POST /api/auth/reenviar-verificacion - Reenvía el correo de verificación. */
router.post('/reenviar-verificacion', reenviarVerificacion);

export default router;