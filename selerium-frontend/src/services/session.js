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
  const LOGOUT_MARK_KEY = 'selerium:logoutMark';

  /**
   * Marca compartida entre pestañas para invalidar copias que el navegador
   * guarda en la caché de historial (bfcache).
   *
   * sessionStorage se restaura junto con la entrada del historial, así que no
   * sirve para detectar un logout ocurrido después de cachear la página.
   */
  function getLogoutMark() {
    try {
      return localStorage.getItem(LOGOUT_MARK_KEY) || '0';
    } catch (error) {
      return '0';
    }
  }

  function markLogout() {
    try {
      localStorage.setItem(LOGOUT_MARK_KEY, String(Date.now()));
    } catch (error) {
      // Sin localStorage el logout normal sigue funcionando; solo se pierde
      // la invalidación de páginas restauradas desde bfcache.
    }
  }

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
    const teniaToken = Boolean(sessionStorage.getItem(TOKEN_KEY));

    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_TYPE_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(ACTIVATION_USER_KEY);
    sessionStorage.removeItem(ACTIVATION_EMAIL_KEY);

    // Solo invalidamos las copias cacheadas si de verdad había una sesión.
    // Así, abrir una vista protegida sin sesión no afecta a otras pestañas.
    if (teniaToken) markLogout();
  }

  window.SeleriumSession = {
    saveSession,
    updateUser,
    getToken,
    getUser,
    getRole,
    isAuthenticated,
    clearSession,
    getLogoutMark,
  };
})();
