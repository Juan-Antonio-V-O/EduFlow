// src/js/auth-guard.js
/**
 * Protección de páginas privadas.
 *
 * Se carga después de session.js y api.js. Hace tres cosas:
 *  1. Si no hay token, manda al login.
 *  2. Valida el token contra GET /api/auth/me y refresca los datos del usuario.
 *  3. Actualiza el nombre/avatar visibles y maneja el cierre de sesión.
 *
 * Las páginas que necesiten esperar la validación pueden usar:
 *   const user = await window.SeleriumAuthReady;
 */
(function () {
  function urlLogin() {
    return window.location.pathname.includes('/Templates/')
      ? '../../index.html'
      : './index.html';
  }

  function irAlLogin() {
    if (window.SeleriumSession) SeleriumSession.clearSession();
    window.location.replace(urlLogin());
  }

  function etiquetaRol(role) {
    if (role === 'teacher') return 'Profesor';
    if (role === 'student') return 'Estudiante';
    return 'Usuario';
  }

  /**
   * Cada carpeta de Templates corresponde a un rol. Si un usuario entra a la
   * carpeta equivocada lo devolvemos a su portal, sin exponer vistas ajenas.
   */
  function rolRequerido() {
    if (window.location.pathname.includes('/Templates/Profesores/')) return 'teacher';
    if (window.location.pathname.includes('/Templates/Alumnos/')) return 'student';
    return '';
  }

  function urlInicioPorRol(role) {
    const carpeta = role === 'teacher' ? 'Profesores' : 'Alumnos';
    const enTemplates = window.location.pathname.includes('/Templates/');
    return enTemplates
      ? `../../Templates/${carpeta}/inicio.html`
      : `./Templates/${carpeta}/inicio.html`;
  }

  function redirigirSiRolIncorrecto(user) {
    const requerido = rolRequerido();
    if (!requerido || !user || user.role === requerido) return false;

    window.location.replace(urlInicioPorRol(user.role));
    return true;
  }

  function pintarUsuario(user) {
    if (!user || !window.SeleriumUI) return;

    const nombre = user.name || user.email || 'Usuario';
    const rol = etiquetaRol(user.role);
    const detalle = user.matricula ? `${rol} · ${user.matricula}` : rol;
    const iniciales = SeleriumUI.initials(nombre);

    document.querySelectorAll('.profile').forEach((profile) => {
      const nombreEl = profile.querySelector('strong');
      const detalleEl = profile.querySelector('small');
      const avatarEl = profile.querySelector('.avatar');

      if (nombreEl) nombreEl.textContent = nombre;
      if (detalleEl) detalleEl.textContent = detalle;
      if (avatarEl) avatarEl.textContent = iniciales;
    });

    document.querySelectorAll('[data-session-name]').forEach((el) => {
      el.textContent = nombre;
    });

    document.querySelectorAll('[data-session-role]').forEach((el) => {
      el.textContent = rol;
    });

    document.querySelectorAll('[data-session-matricula]').forEach((el) => {
      el.textContent = user.matricula || '';
    });

    document.querySelectorAll('[data-session-avatar]').forEach((el) => {
      el.textContent = iniciales;
    });
  }

  function manejarLogout(event) {
    const enlace = event.target.closest('a.logout, [data-logout]');
    if (!enlace) return;

    event.preventDefault();
    if (window.SeleriumSession) SeleriumSession.clearSession();
    window.location.replace(urlLogin());
  }

  if (!window.SeleriumSession || !SeleriumSession.isAuthenticated()) {
    window.SeleriumAuthReady = Promise.resolve(null);
    irAlLogin();
    return;
  }

  // Al volver con Atrás/Adelante, el navegador puede restaurar esta página
  // desde su caché (bfcache) con el DOM y el sessionStorage antiguos. La
  // marca de logout nos dice si la sesión se cerró después de cachearla.
  const marcaLogoutAlCargar = SeleriumSession.getLogoutMark();

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;

    if (
      !SeleriumSession.isAuthenticated() ||
      SeleriumSession.getLogoutMark() !== marcaLogoutAlCargar
    ) {
      irAlLogin();
    }
  });

  window.SeleriumAuthReady = (async function () {
    try {
      const respuesta = await SeleriumAPI.get('/api/auth/me');
      const user = respuesta && respuesta.data;

      if (!user) {
        irAlLogin();
        return null;
      }

      if (redirigirSiRolIncorrecto(user)) return null;

      SeleriumSession.updateUser(user);
      pintarUsuario(user);
      return user;
    } catch (error) {
      if (error.status === 401 || error.status === 403 || error.status === 404) {
        irAlLogin();
        return null;
      }

      // Si el backend está caído, no borramos una sesión que podría seguir
      // siendo válida. Las vistas mostrarán su propio error de conexión.
      console.warn('No se pudo validar la sesión contra el backend:', error.message);
      const user = SeleriumSession.getUser();
      if (redirigirSiRolIncorrecto(user)) return null;
      pintarUsuario(user);
      return user;
    }
  })();

  document.addEventListener('click', manejarLogout);
})();
