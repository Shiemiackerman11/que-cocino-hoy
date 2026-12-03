/**
 * @fileoverview Script SQL con correcciones y extensiones para la integración con la API de Spoonacular.
 * Modifica tipos de datos de recetas, elimina obligatoriedad de autores locales y crea la tabla de puntuaciones externas.
 */

-- =====================================================
-- CORRECCIONES PARA INTEGRACIÓN CON SPOONACULAR
-- Ejecutar en la base de datos que_cocino_hoy
-- =====================================================

-- 1. Permitir que el ID de la receta sea BIGINT (Spoonacular usa IDs muy grandes)
ALTER TABLE receta ALTER COLUMN id_receta TYPE BIGINT;

-- 2. Permitir que las recetas de Spoonacular no tengan un usuario local asignado
ALTER TABLE receta ALTER COLUMN id_usuario DROP NOT NULL;

-- 3. Permitir que las recetas de Spoonacular no tengan un administrador asignado
ALTER TABLE receta ALTER COLUMN id_admin DROP NOT NULL;

-- 4. Crear la tabla para guardar las puntuaciones de recetas externas
CREATE TABLE IF NOT EXISTS puntuacion_externa (
    id_usuario INTEGER NOT NULL,
    receta_id BIGINT NOT NULL,
    valor SMALLINT NOT NULL,
    fecha TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_puntuacion_externa PRIMARY KEY (id_usuario, receta_id),
    
    CONSTRAINT fk_puntuacion_externa_usuario 
        FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE,
        
    CONSTRAINT chk_puntuacion_externa_valor 
        CHECK (valor BETWEEN 1 AND 5)
);

-- =====================================================
-- FIN DEL SCRIPT
-- =====================================================