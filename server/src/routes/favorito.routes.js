/**
 * @fileoverview Rutas REST para la gestión de recetas favoritas de Spoonacular.
 */

import express from 'express';
import { verifyToken, requireRole } from '../middlewares/authMiddleware.js';
import {
    listarFavoritos, agregarFavorito, quitarFavorito,
} from '../controllers/favorito.controller.js';

const router = express.Router();

// Exigir autenticación y rol de usuario
router.use(verifyToken, requireRole('usuario'));

/** GET /api/favoritos - Lista las recetas favoritas del usuario. */
router.get('/', listarFavoritos);

/** POST /api/favoritos - Agrega una receta a favoritos. */
router.post('/', agregarFavorito);

/** DELETE /api/favoritos/:id - Elimina una receta de favoritos. */
router.delete('/:id', quitarFavorito);

export default router;
