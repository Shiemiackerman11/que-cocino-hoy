/**
 * @fileoverview Script de migración para la verificación de correo electrónico en usuarios.
 * Elimina restricciones previas que exigían aprobación administrativa inmediata para la activación.
 */

-- Permite activar una cuenta de usuario al verificar su correo sin requerir
-- aprobación administrativa ni asignación previa de id_admin.
ALTER TABLE usuario
    DROP CONSTRAINT IF EXISTS chk_usuario_activo_con_admin;
