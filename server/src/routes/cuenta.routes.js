/**
 * @fileoverview Rutas REST para la gestión de cuentas de usuario y perfiles personales.
 */

import express from 'express';
import { verifyToken, requireRole } from '../middlewares/authMiddleware.js';
import {
    obtenerPerfil, actualizarPerfil, cambiarPassword, desactivarCuenta,
} from '../controllers/cuenta.controller.js';

const router = express.Router();

// Exigir autenticación para todas las rutas de cuenta
router.use(verifyToken);

/** GET /api/cuenta - Obtiene el perfil de la cuenta actual. */
router.get('/', obtenerPerfil);

/** PATCH /api/cuenta/perfil - Actualiza los datos del perfil. */
router.patch('/perfil', actualizarPerfil);

/** PUT /api/cuenta/password - Cambia la contraseña de acceso. */
router.put('/password', cambiarPassword);

/** POST /api/cuenta/desactivar - Desactiva la cuenta del usuario. */
router.post('/desactivar', requireRole('usuario'), desactivarCuenta);

export default router;
