/**
 * @fileoverview Conexión y configuración del pool de conexiones para la base de datos PostgreSQL.
 * Utiliza las variables de entorno para establecer los parámetros de conexión.
 */

import pkg from 'pg';
import 'dotenv/config';

const { Pool } = pkg;

/**
 * Instancia del pool de conexiones a la base de datos PostgreSQL.
 * Permite ejecutar consultas concurrentes de manera eficiente utilizando las credenciales del entorno.
 * @type {import('pg').Pool}
 */
export const pool = new Pool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
});