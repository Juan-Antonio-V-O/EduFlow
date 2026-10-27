// src/controllers/auth.controller.js

// 1. Importamos la función lógica desde la capa de servicios
const { loginService, activateAccountService } = require('../services/auth.service');

/**
 * Controlador para la ruta POST /api/auth/login.
 * Su responsabilidad es:
 * 1. Recibir la petición HTTP (req).
 * 2. Validar que vengan los datos obligatorios.
 * 3. Llamar al servicio que hace el trabajo pesado.
 * 4. Responder con el código de estado HTTP adecuado (res).
 */
const login = async (req, res) => {
  try {
    // Extraemos las credenciales que el cliente envió en el cuerpo de la petición (JSON)
    // El operador '||' permite aceptar tanto 'identifier' como 'email'
    const identifier = req.body.identifier || req.body.email;
    const { password } = req.body;

    // Validación básica: si alguno de los dos campos viene vacío, respondemos error 400 (Bad Request)
    if (!identifier || !password) {
      return res.status(400).json({
        message: 'Correo/Matrícula y contraseña son requeridos'
      });
    }

    // Llamamos al servicio con 'await' porque hace operaciones asíncronas con la base de datos
    const result = await loginService(identifier, password);

    // Si el usuario necesita cambiar su contraseña antes de poder usar la app
    if (result.status === 'REQUIERES_ACTIVACION') {
      return res.status(200).json({
        requiresActivation: true,
        data: result
      });
    }

    // Si el inicio de sesión fue normal y exitoso
    return res.status(200).json({
      requiresActivation: false,
      data: result
    });

  } catch (error) {
    // Si en el servicio se lanzó un 'throw new Error(...)', el flujo cae aquí.
    // Respondemos con status 400 (o 401 según convenga) y el mensaje de error capturado.
    return res.status(400).json({ message: error.message });
  }
};

const activate = async (req, res) => {
  try {
    // 1. Extraemos los datos que envía el frontend en el cuerpo de la petición (JSON)
    const { userId, newPassword } = req.body;

    // 2. Validadción básica de presencia de datos obligatorios
    if (!userId || !newPassword) {
      return res.status(400).json({
        message: 'El identificador de usuario y la nueva contraseña son requeridos.'
      });
    }

    // 3. Ejecutamos la lógica en el servicio
    const result = await activateAccountService(userId, newPassword);

    // 4. Respodemos con éxito (código 200) y un mensaje de confirmación
    return res.status(200).json(result);

  } catch (error) {
    // Si la contrasela era menor a 6 caracteres, el ususario no existe o ya estaba activo
    return res.status(400).json({ message: error.message });
  }
};

// Exportamos el controlador para registrarlo en el archivo de rutas (auth.routes.js)
module.exports = { login, activate };