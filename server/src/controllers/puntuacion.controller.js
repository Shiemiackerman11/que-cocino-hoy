/**
 * @fileoverview Controlador para la gestión de valoraciones y puntuaciones (estrellas) de recetas locales y externas.
 * Permite registrar, actualizar y eliminar puntuaciones otorgadas por los usuarios.
 */

import { pool } from '../../db.js';
import { HttpError } from '../utils/httpError.js';
import { conTransaccion } from '../utils/transaccion.js';
import { validarId } from '../utils/validators.js';

/**
 * Registra o actualiza la puntuación de una receta (local o externa de Spoonacular).
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const puntuarReceta = async (req, res) => {
    const idReceta = validarId(req.params.id);
    const valor = (req.body ?? {}).valor;
    
    if (!Number.isInteger(valor) || valor < 1 || valor > 5) {
        throw new HttpError(400, 'La puntuación debe ser un número entero del 1 al 5');
    }

    try {
        // 1. Verificamos si la receta existe en nuestra tabla local
        const { rows } = await pool.query('SELECT id_receta FROM receta WHERE id_receta = $1', [idReceta]);
        
        if (rows.length > 0) {
            // ES UNA RECETA LOCAL: Usamos la tabla puntuacion normal
            await pool.query(
                `INSERT INTO puntuacion (id_usuario, id_receta, valor)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (id_usuario, id_receta)
                 DO UPDATE SET valor = EXCLUDED.valor, fecha = now()`,
                [req.auth.id, idReceta, valor]
            );
        } else {
            // ES UNA RECETA DE SPOONACULAR: Usamos la tabla externa
            await pool.query(
                `INSERT INTO puntuacion_externa (id_usuario, receta_id, valor)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (id_usuario, receta_id)
                 DO UPDATE SET valor = EXCLUDED.valor`,
                [req.auth.id, idReceta, valor]
            );
        }

        res.json({ mensaje: 'Puntuación registrada', mi_puntuacion: valor });
    } catch (error) {
        console.error("Error al puntuar:", error);
        throw new HttpError(500, 'No se pudo guardar la puntuación');
    }
};

/**
 * Elimina la puntuación otorgada por el usuario a una receta (local o externa).
 * @param {import('express').Request} req - Objeto de petición HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 */
export const eliminarPuntuacion = async (req, res) => {
    const idReceta = validarId(req.params.id);

    try {
        // Intentamos borrar de la local primero
        const { rowCount } = await pool.query(
            'DELETE FROM puntuacion WHERE id_usuario = $1 AND id_receta = $2',
            [req.auth.id, idReceta]
        );

        // Si no se borró nada, intentamos en la externa
        if (rowCount === 0) {
            await pool.query(
                'DELETE FROM puntuacion_externa WHERE id_usuario = $1 AND receta_id = $2',
                [req.auth.id, idReceta]
            );
        }

        res.json({ mensaje: 'Puntuación eliminada', mi_puntuacion: null });
    } catch (error) {
        console.error("Error al eliminar puntuación:", error);
        throw new HttpError(500, 'No se pudo eliminar la puntuación');
    }
};