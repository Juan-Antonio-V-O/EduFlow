// src/controllers/perfil.controller.js
/**
 * Controlador del perfil del usuario autenticado.
 *
 * La lógica de negocio vive en src/services/perfil.service.js. Este archivo
 * solo lee la petición, llama al servicio y devuelve JSON uniforme.
 *
 * Todas las rutas exigen JWT; el uid SIEMPRE se toma de req.user, nunca del
 * body, para que un usuario no pueda modificar el perfil de otro.
 */

const perfilService = require('../services/perfil.service');
const { responderError } = require('../utils/responder-error');

/**
 * GET /api/auth/me
 * Devuelve el perfil público del usuario autenticado.
 */
const obtenerPerfil = async (req, res) => {
  try {
    const perfil = await perfilService.obtenerPerfil(req.user.uid);

    return res.json({
      success: true,
      data: perfil,
    });
  } catch (error) {
    return responderError(res, error, 'Error al obtener perfil:');
  }
};

/**
 * PATCH /api/auth/me
 * Actualiza el nombre visible del usuario autenticado.
 */
const actualizarPerfil = async (req, res) => {
  try {
    const perfil = await perfilService.actualizarPerfil(
      req.user.uid,
      req.body || {}
    );

    return res.json({
      success: true,
      message: 'Perfil actualizado correctamente.',
      data: perfil,
    });
  } catch (error) {
    return responderError(res, error, 'Error al actualizar perfil:');
  }
};

/**
 * POST /api/auth/change-password
 * Cambia la contraseña verificando primero la contraseña actual.
 */
const cambiarPassword = async (req, res) => {
  try {
    const body = req.body || {};
    const resultado = await perfilService.cambiarPassword(
      req.user.uid,
      body.currentPassword,
      body.newPassword
    );

    return res.json({
      success: true,
      message: 'Contraseña actualizada correctamente.',
      data: resultado,
    });
  } catch (error) {
    return responderError(res, error, 'Error al cambiar contraseña:');
  }
};

module.exports = {
  obtenerPerfil,
  actualizarPerfil,
  cambiarPassword,
};
