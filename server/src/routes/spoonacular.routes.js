/**
 * @fileoverview Rutas REST para la integración con la API externa de Spoonacular.
 */

import express from 'express';
import { authOpcional } from '../middlewares/authMiddleware.js';
import {
    listarCategorias, obtenerCategoria, listarRecetas, obtenerReceta,
} from '../controllers/spoonacular.controller.js';

const router = express.Router();

/** GET /api/spoonacular/categorias - Lista categorías externas de Spoonacular. */
router.get('/categorias', listarCategorias);

/** GET /api/spoonacular/categorias/:id - Obtiene detalle de una categoría externa. */
router.get('/categorias/:id', obtenerCategoria);

/** GET /api/spoonacular/recetas - Busca recetas en Spoonacular. */
router.get('/recetas', listarRecetas);

// Público; con sesión de usuario además indica si la receta es favorita.
/** GET /api/spoonacular/recetas/:id - Obtiene detalle de una receta externa. */
router.get('/recetas/:id', authOpcional, obtenerReceta);

export default router;
