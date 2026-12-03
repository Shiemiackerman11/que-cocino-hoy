/**
 * @fileoverview Controlador para la integración y consumo de la API externa de recetas Spoonacular.
 * Gestiona el listado de categorías externas, búsqueda de recetas por términos o ingredientes y consulta de detalles con estado de favoritos/puntuaciones.
 */

import { pool } from '../../db.js';
import { HttpError } from '../utils/httpError.js';
import { paginacion, validarId } from '../utils/validators.js';
import {
    buscarCategoria, categoriaPublica, categoriasOrdenadas,
} from '../config/categorias-spoonacular.js';
import {
    aRecetaDetalle, aRecetaLista, buscarRecetas, contarRecetasCategoria, obtenerRecetaSpoonacular,
} from '../services/spoonacular.service.js';

/** Límite máximo de ingredientes permitidos en la búsqueda. */
const MAX_INGREDIENTES = 10;
/** Longitud máxima permitida para los términos de búsqueda de texto. */
const MAX_LARGO_TERMINO = 100;

// Si el conteo falla (cuota agotada, sin clave...) la categoría se muestra igual, sin número.
/**
 * Adjunta el conteo de recetas disponibles a una categoría de Spoonacular.
 * @param {Object} categoria - Objeto de categoría.
 * @returns {Promise<Object>} Categoría con su propiedad de cantidad agregada.
 */
async function conCantidad(categoria) {
    let cantidad = null;
    try {
        cantidad = await contarRecetasCategoria(categoria);
    } catch (error) {
        console.error(`[spoonacular] No se pudo contar la categoría "${categoria.id}": ${error.message}`);
    }
    return { ...categoriaPublica(categoria), cantidad };
}

// ---------- Categorías ----------
/**
 * Lista todas las categorías disponibles con su conteo de recetas de Spoonacular.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const listarCategorias = async (req, res) => {
    res.json(await Promise.all(categoriasOrdenadas().map(conCantidad)));
};

/**
 * Obtiene una categoría específica de Spoonacular junto con su conteo de recetas.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const obtenerCategoria = async (req, res) => {
    const categoria = buscarCategoria(String(req.params.id));
    if (!categoria) throw new HttpError(404, 'Categoría no encontrada');
    res.json(await conCantidad(categoria));
};

// ---------- Recetas ----------
/**
 * Valida y sanitiza un término de texto opcional para búsquedas en Spoonacular.
 * @param {*} valor - Valor recibido.
 * @param {string} campo - Nombre del campo para mensajes de error.
 * @returns {string} Texto sanitizado.
 */
function textoOpcional(valor, campo) {
    if (typeof valor !== 'string' || !valor.trim()) return '';
    const texto = valor.trim();
    if (texto.length > MAX_LARGO_TERMINO) {
        throw new HttpError(400, `${campo} no puede exceder ${MAX_LARGO_TERMINO} caracteres`);
    }
    return texto;
}

/**
 * Procesa y valida una lista de ingredientes separados por comas.
 * @param {*} valor - Valor recibido.
 * @returns {Array<string>} Lista de ingredientes limpios.
 */
function listaIngredientes(valor) {
    if (typeof valor !== 'string') return [];
    return valor
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.slice(0, 40))
        .slice(0, MAX_INGREDIENTES);
}

// GET /api/spoonacular/recetas?q=&ingredientes=a,b&categoria=postres&pagina=1&limite=12
/**
 * Busca y lista recetas en la API de Spoonacular según texto, ingredientes o categoría.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const listarRecetas = async (req, res) => {
    const q = textoOpcional(req.query.q, 'La búsqueda');
    const ingredientes = listaIngredientes(req.query.ingredientes);

    let categoria = null;
    if (typeof req.query.categoria === 'string' && req.query.categoria) {
        categoria = buscarCategoria(req.query.categoria);
        if (!categoria) throw new HttpError(404, 'Categoría no encontrada');
    }
    if (!q && !ingredientes.length && !categoria) {
        throw new HttpError(400, 'Indica un texto de búsqueda, ingredientes o una categoría');
    }

    const { pagina, limite, offset } = paginacion(req.query, 24);
    const { resultados, total } = await buscarRecetas({ q, ingredientes, categoria, limite, offset });

    res.json({
        datos: resultados.map((r) => aRecetaLista(r, categoria)),
        paginacion: { pagina, limite, total, total_paginas: Math.ceil(total / limite) },
    });
};

// GET /api/spoonacular/recetas/:id  (con sesión de usuario también indica si es favorita)
/**
 * Obtiene el detalle completo de una receta de Spoonacular y verifica si el usuario la marcó como favorita o puntuó.
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const obtenerReceta = async (req, res) => {
    const id = validarId(req.params.id);
    const receta = aRecetaDetalle(await obtenerRecetaSpoonacular(id));

    receta.favorita = false;
    receta.mi_puntuacion = null;

    if (req.auth?.rol === 'usuario') {
        const idUsuario = req.auth.id;

        // 1. Verificar si es favorita
        const resFavorito = await pool.query(
            'SELECT 1 FROM favorito_api WHERE id_usuario = $1 AND spoonacular_id = $2',
            [idUsuario, id]
        );
        receta.favorita = resFavorito.rowCount > 0;

        // 2. Verificar si ya le dio estrellas (usando la tabla externa que creamos)
        const resPuntuacion = await pool.query(
            'SELECT valor FROM puntuacion_externa WHERE id_usuario = $1 AND receta_id = $2',
            [idUsuario, id]
        );
        if (resPuntuacion.rows[0]) {
            receta.mi_puntuacion = resPuntuacion.rows[0].valor;
        }
    }

    res.json(receta);
};