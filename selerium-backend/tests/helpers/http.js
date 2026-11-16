// tests/helpers/http.js
/**
 * Utilidades HTTP para probar la app real de Express sin abrir el puerto 3000.
 *
 * Cada archivo de test arranca su propio servidor en un puerto efímero
 * (127.0.0.1:0), así que varias suites pueden ejecutarse en paralelo.
 */

require('../setup');

const app = require('../../src/app');
const { generarToken } = require('../../src/services/token.service');

/**
 * Arranca la app y devuelve la URL base y una función de cierre.
 *
 * @returns {Promise<{baseUrl:string, cerrar:() => Promise<void>}>}
 */
function iniciarServidor() {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();

      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        cerrar: () =>
          new Promise((cerrar, fallar) => {
            server.close((error) => (error ? fallar(error) : cerrar()));
          }),
      });
    });

    server.once('error', reject);
  });
}

/**
 * Realiza una petición HTTP y devuelve estado, cabeceras y cuerpo parseado.
 *
 * @param {string} baseUrl
 * @param {string} ruta
 * @param {{
 *   method?: string,
 *   body?: Object|FormData|string,
 *   token?: string,
 *   headers?: Object,
 * }} [opciones]
 * @returns {Promise<{status:number, headers:Headers, body:*}>}
 */
async function pedir(baseUrl, ruta, opciones = {}) {
  const { method = 'GET', body, token, headers = {} } = opciones;
  const cabeceras = { ...headers };

  if (token) {
    cabeceras.authorization = `Bearer ${token}`;
  }

  let cuerpo;

  if (body instanceof FormData) {
    cuerpo = body;
  } else if (body !== undefined) {
    cabeceras['content-type'] = 'application/json';
    cuerpo = JSON.stringify(body);
  }

  const respuesta = await fetch(`${baseUrl}${ruta}`, {
    method,
    headers: cabeceras,
    body: cuerpo,
  });

  const tipo = respuesta.headers.get('content-type') || '';
  let datos = null;

  if (tipo.includes('application/json')) {
    datos = await respuesta.json();
  } else {
    datos = await respuesta.text();
  }

  return {
    status: respuesta.status,
    headers: respuesta.headers,
    body: datos,
  };
}

/**
 * Crea un JWT válido sin pasar por /login.
 *
 * @param {{uid:string, role:string, email?:string, name?:string, matricula?:string}} usuario
 * @returns {string}
 */
function tokenDe(usuario) {
  return generarToken({
    uid: usuario.uid || 'uid-test',
    role: usuario.role || 'student',
    email: usuario.email || 'test@escuela.edu',
    name: usuario.name || 'Usuario de prueba',
    matricula: usuario.matricula || 'A0000000',
  });
}

module.exports = {
  iniciarServidor,
  pedir,
  tokenDe,
};
