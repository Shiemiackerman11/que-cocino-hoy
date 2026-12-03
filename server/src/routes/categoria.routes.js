/**
 * @fileoverview Rutas REST para la gestión y consulta de categorías de recetas.
 */

import express from 'express';
import { verifyToken, requireRole } from '../middlewares/authMiddleware.js';
import {
    listarCategorias, crearCategoria, actualizarCategoria, eliminarCategoria,
} from '../controllers/categoria.controller.js';

const router = express.Router();

/** GET /api/categorias - Lista todas las categorías con conteo de recetas. */
router.get('/', listarCategorias);

/** POST /api/categorias - Crea una categoría (solo administradores). */
router.post('/', verifyToken, requireRole('admin'), crearCategoria);

/** PUT /api/categorias/:id - Actualiza una categoría (solo administradores). */
router.put('/:id', verifyToken, requireRole('admin'), actualizarCategoria);

/** DELETE /api/categorias/:id - Elimina una categoría (solo administradores). */
router.delete('/:id', verifyToken, requireRole('admin'), eliminarCategoria);

export default router;
