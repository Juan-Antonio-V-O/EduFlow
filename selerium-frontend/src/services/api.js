// src/services/api.js
/**
 * Cliente HTTP único del frontend.
 *
 * - Centraliza la URL del backend.
 * - Adjunta el JWT en todas las peticiones protegidas.
 * - Soporta JSON y FormData (subida de archivos).
 * - Normaliza los errores del backend: { success, message, code }.
 * - Ante un 401 limpia la sesión y regresa al login.
 *
 * Para cambiar el backend sin tocar código se puede definir
 * `window.SELERIUM_API_URL` antes de cargar este archivo.
 */
(function () {
  // Si no se define SELERIUM_API_URL, usa el mismo host desde el que se abrió
  // la página (localhost o la IP de la red local) y el puerto del backend.
  const hostActual = window.location.hostname || 'localhost';
  const API_BASE_URL = (
    window.SELERIUM_API_URL || `http://${hostActual}:3000`
  ).replace(/\/+$/, '');

  function estaEnLogin() {
    return Boolean(document.getElementById('login-form'));
  }

  function urlLogin() {
    // Las páginas de Templates viven dos niveles abajo de la raíz del front.
    return window.location.pathname.includes('/Templates/')
      ? '../../index.html'
      : './index.html';
  }

  function obtenerToken() {
    return window.SeleriumSession ? SeleriumSession.getToken() : '';
  }

  function limpiarSesionYRedirigir() {
    if (window.SeleriumSession) SeleriumSession.clearSession();
    if (!estaEnLogin()) window.location.replace(urlLogin());
  }

  // -----------------------------------------------------------------
  // Barra de progreso global
  // -----------------------------------------------------------------
  // Se crea de forma perezosa para que api.js pueda cargarse en el login
  // antes de que exista el resto de la interfaz.
  let peticionesActivas = 0;
  let barraProgreso = null;

  function obtenerBarraProgreso() {
    if (barraProgreso && document.body.contains(barraProgreso)) {
      return barraProgreso;
    }

    if (!document.body) return null;

    barraProgreso = document.getElementById('selerium-global-progress');

    if (!barraProgreso) {
      barraProgreso = document.createElement('div');
      barraProgreso.id = 'selerium-global-progress';
      barraProgreso.className = 'global-progress';
      barraProgreso.setAttribute('aria-hidden', 'true');
      document.body.appendChild(barraProgreso);
    }

    return barraProgreso;
  }

  function iniciarProgreso() {
    peticionesActivas += 1;
    const barra = obtenerBarraProgreso();
    if (barra) barra.classList.add('is-active');
  }

  function terminarProgreso() {
    peticionesActivas = Math.max(0, peticionesActivas - 1);
    if (peticionesActivas > 0) return;

    const barra = obtenerBarraProgreso();
    if (barra) barra.classList.remove('is-active');
  }

  /**
   * Realiza una petición al backend.
   *
   * @param {string} path Ruta relativa, por ejemplo "/api/cursos".
   * @param {Object} [options]
   * @param {string} [options.method="GET"]
   * @param {*} [options.body] Objeto JSON, string o FormData.
   * @param {boolean} [options.auth=true] Adjuntar Authorization.
   * @param {Object} [options.headers] Cabeceras adicionales.
   * @param {number} [options.timeout] Tiempo máximo en ms; 0 lo desactiva.
   * @returns {Promise<Object|null>} JSON de respuesta.
   */
  async function request(path, options = {}) {
    const {
      method = 'GET',
      body,
      auth = true,
      headers = {},
    } = options;

    const finalHeaders = { ...headers };

    if (!finalHeaders.Accept) {
      finalHeaders.Accept = 'application/json';
    }

    if (auth) {
      const token = obtenerToken();
      if (token) finalHeaders.Authorization = `Bearer ${token}`;
    }

    let payload = body;

    // FormData debe enviarse tal cual para que el navegador agregue el boundary.
    if (body !== undefined && body !== null && !(body instanceof FormData)) {
      if (typeof body !== 'string') {
        finalHeaders['Content-Type'] = finalHeaders['Content-Type'] || 'application/json';
        payload = JSON.stringify(body);
      }
    }

    // Las subidas pueden tardar más que una consulta normal.
    const timeoutMs = Number.isFinite(options.timeout)
      ? options.timeout
      : body instanceof FormData
        ? 60000
        : 15000;

    const controller = new AbortController();
    const timeoutId = timeoutMs > 0
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : 0;

    let response;
    let texto = '';

    iniciarProgreso();

    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: finalHeaders,
        body: payload,
        signal: controller.signal,
      });

      texto = await response.text();
    } catch (networkError) {
      const error = new Error(
        networkError && networkError.name === 'AbortError'
          ? 'La petición tardó demasiado. Comprueba tu conexión e inténtalo de nuevo.'
          : 'No se pudo conectar con el servidor. Revisa que el backend esté encendido.'
      );

      error.cause = networkError;
      error.status = 0;
      if (networkError && networkError.name === 'AbortError') {
        error.code = 'TIMEOUT';
      }

      throw error;
    } finally {
      window.clearTimeout(timeoutId);
      terminarProgreso();
    }

    let data = null;

    if (texto) {
      try {
        data = JSON.parse(texto);
      } catch (parseError) {
        data = { message: texto };
      }
    }

    if (!response.ok) {
      const error = new Error(
        (data && data.message) || `Error HTTP ${response.status}.`
      );
      error.status = response.status;
      error.code = data && data.code;
      error.details = data;

      // Token ausente, inválido o expirado.
      if (response.status === 401 && auth) {
        limpiarSesionYRedirigir();
      }

      throw error;
    }

    return data;
  }

  function get(path, options = {}) {
    return request(path, { ...options, method: 'GET' });
  }

  function post(path, body, options = {}) {
    return request(path, { ...options, method: 'POST', body });
  }

  function patch(path, body, options = {}) {
    return request(path, { ...options, method: 'PATCH', body });
  }

  function del(path, options = {}) {
    return request(path, { ...options, method: 'DELETE' });
  }

  function upload(path, formData, options = {}) {
    return request(path, { ...options, method: 'POST', body: formData });
  }

  /**
   * Atajos usados por las vistas conectadas.
   */
  function getCursos() {
    return get('/api/cursos');
  }

  function getTareas() {
    return get('/api/tareas');
  }

  function getTarea(tareaId) {
    return get(`/api/tareas/${encodeURIComponent(tareaId)}`);
  }

  function getMiEntrega(tareaId) {
    return get(`/api/tareas/${encodeURIComponent(tareaId)}/mi-entrega`);
  }

  function entregarTarea(tareaId, archivo) {
    const formData = new FormData();
    formData.append('tareaId', tareaId);
    formData.append('archivo', archivo);
    return upload('/api/tareas/entregar', formData);
  }

  window.SeleriumAPI = {
    baseUrl: API_BASE_URL,
    request,
    get,
    post,
    patch,
    del,
    upload,
    getCursos,
    getTareas,
    getTarea,
    getMiEntrega,
    entregarTarea,
  };
})();
