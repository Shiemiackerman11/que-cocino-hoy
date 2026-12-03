/**
 * @fileoverview Rutas REST para la administración y moderación del sistema.
 * Protegidas para acceso exclusivo de usuarios con rol de administrador.
 */

import express from 'express';
import { verifyToken, requireRole } from '../middlewares/authMiddleware.js';
import {
    resumen, listarUsuarios, cambiarEstadoUsuario,
    listarRecetasModeracion, validarReceta,
} from '../controllers/admin.controller.js';

const router = express.Router();

// Exigir autenticación y rol de administrador para todas las rutas de este enrutador
router.use(verifyToken, requireRole('admin'));

/** GET /api/admin/resumen - Obtiene estadísticas generales del sistema. */
router.get('/resumen', resumen);

/** GET /api/admin/usuarios - Lista usuarios registrados. */
router.get('/usuarios', listarUsuarios);

/** PATCH /api/admin/usuarios/:id/estado - Cambia el estado de una cuenta de usuario. */
router.patch('/usuarios/:id/estado', cambiarEstadoUsuario);

/** GET /api/admin/recetas - Lista recetas en cola de moderación. */
router.get('/recetas', listarRecetasModeracion);

/** PATCH /api/admin/recetas/:id/validacion - Aprueba o rechaza una receta. */
router.patch('/recetas/:id/validacion', validarReceta);

export default router;
