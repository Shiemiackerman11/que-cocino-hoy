/**
 * @fileoverview Rutas REST para la gestión y consulta de recetas locales y sus puntuaciones.
 */

import express from 'express';
import { verifyToken, authOpcional, requireRole } from '../middlewares/authMiddleware.js';
import {
    listarRecetas, sugerirReceta, obtenerReceta, listarMisRecetas,
    crearReceta, actualizarReceta, eliminarReceta,
} from '../controllers/receta.controller.js';
import { puntuarReceta, eliminarPuntuacion } from '../controllers/puntuacion.controller.js';

const router = express.Router();

// Públicas (el orden importa: las rutas fijas van antes de /:id)
/** GET /api/recetas - Lista el catálogo público de recetas. */
router.get('/', listarRecetas);

/** GET /api/recetas/sugerencia - Sugiere una receta al azar ("¿Qué cocino hoy?"). */
router.get('/sugerencia', sugerirReceta);

// Usuario autenticado
/** GET /api/recetas/mias - Lista las recetas creadas por el usuario autenticado. */
router.get('/mias', verifyToken, requireRole('usuario'), listarMisRecetas);

/** POST /api/recetas - Crea una nueva receta. */
router.post('/', verifyToken, requireRole('usuario'), crearReceta);

// Detalle: público, pero el autor y los admins también ven recetas no publicadas
/** GET /api/recetas/:id - Obtiene el detalle de una receta. */
router.get('/:id', authOpcional, obtenerReceta);

/** PUT /api/recetas/:id - Actualiza una receta propia. */
router.put('/:id', verifyToken, requireRole('usuario'), actualizarReceta);

/** DELETE /api/recetas/:id - Elimina una receta. */
router.delete('/:id', verifyToken, requireRole('usuario', 'admin'), eliminarReceta);

/** POST /api/recetas/:id/puntuacion - Califica una receta con estrellas. */
router.post('/:id/puntuacion', verifyToken, requireRole('usuario'), puntuarReceta);

/** DELETE /api/recetas/:id/puntuacion - Elimina la calificación de una receta. */
router.delete('/:id/puntuacion', verifyToken, requireRole('usuario'), eliminarPuntuacion);

export default router;
