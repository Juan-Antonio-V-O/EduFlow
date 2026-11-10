// src/services/session.js
/**
 * Sesión del frontend.
 *
 * El backend devuelve el JWT en el nivel superior del login y los datos
 * públicos del usuario dentro de `data.user`. Guardamos ambos en
 * sessionStorage para que todas las páginas puedan reutilizarlos sin volver
 * a iniciar sesión.
 *
 * Se usa sessionStorage (no localStorage) para que la sesión termine al
 * cerrar la pestaña. El backend sigue siendo la fuente de verdad: el token
 * se valida en cada petición protegida.
 */
(function () {
  const TOKEN_KEY = 'token';
  const TOKEN_TYPE_KEY = 'tokenType';
  const USER_KEY = 'user';
  const ACTIVATION_USER_KEY = 'activationUserId';
  const ACTIVATION_EMAIL_KEY = 'activationEmail';

  /**
   * Guarda la respuesta completa de POST /api/auth/login.
   *
   * @param {Object} payload Respuesta del login: { token, tokenType, data: { user } }
   */
  function saveSession(payload) {
    if (!payload) return;

    const token = payload.token || (payload.data && payload.data.token);
    const user = (payload.data && payload.data.user) || payload.user || null;

    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    if (payload.tokenType) sessionStorage.setItem(TOKEN_TYPE_KEY, payload.tokenType);
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  /**
   * Actualiza los datos del usuario conservando el token.
   * Se usa después de consultar GET /api/auth/me.
   *
   * @param {Object} user
   */
  function updateUser(user) {
    if (!user) return;

    const actual = getUser() || {};
    sessionStorage.setItem(USER_KEY, JSON.stringify({ ...actual, ...user }));
  }

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  }

  function getUser() {
    const raw = sessionStorage.getItem(USER_KEY);
    if (!raw) return null;

    try {
      return JSON.parse(raw);
    } catch (error) {
      console.warn('La sesión guardada no es válida. Se descarta.', error);
      sessionStorage.removeItem(USER_KEY);
      return null;
    }
  }

  function getRole() {
    const user = getUser();
    return user && typeof user.role === 'string' ? user.role : '';
  }

  function isAuthenticated() {
    return Boolean(getToken());
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_TYPE_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(ACTIVATION_USER_KEY);
    sessionStorage.removeItem(ACTIVATION_EMAIL_KEY);
  }

  window.SeleriumSession = {
    saveSession,
    updateUser,
    getToken,
    getUser,
    getRole,
    isAuthenticated,
    clearSession,
  };
})();
