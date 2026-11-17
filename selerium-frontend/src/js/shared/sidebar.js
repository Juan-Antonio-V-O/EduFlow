// src/js/shared/sidebar.js
/**
 * Menú lateral único de Selerium.
 *
 * Sustituye el contenido de <aside class="sidebar"> por la versión canónica
 * (la de Templates/Alumnos/inicio.html). Así todas las vistas comparten el
 * mismo HTML y el mismo estilo, y el enlace activo se calcula solo.
 *
 * Debe cargarse después de session.js y antes de auth-guard.js.
 * El CSS vive en src/assets/styles/navigation.css.
 */
(function () {
  const ICONOS = {
    book: '<path d="M12 5C8 2 3 3 2 4v15c3-2 7-1 10 1 3-2 7-3 10-1V4c-1-1-6-2-10 1Z"/><path d="M12 5v15"/>',
    home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3V10Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18M8 15h1m6 0h1"/>',
    tasks: '<path d="m3 6 2 2 3-4m3 3h10M3 15l2 2 3-4m3 3h10"/>',
    cap: '<path d="m2 8 10-5 10 5-10 5L2 8Z"/><path d="M6 10v6c4 3 8 3 12 0v-6M22 8v7"/>',
    chart: '<path d="M4 20v-5m5 5v-8m5 8V9m5 11V5"/><path d="m3 10 6-4 5 1 7-5"/>',
    library: '<path d="M4 4v16m5-16v16m4-16v16m3-15 4 14M3 20h18"/>',
    messages: '<path d="M14 14H7l-4 3V3h15v7"/><path d="M10 10h11v11l-4-3h-7v-8Z"/>',
    help: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m6 6 3 3m6 6 3 3M6 18l3-3m6-6 3-3"/>',
    logout: '<path d="M9 3H4v18h5m5-14 5 5-5 5M9 12h12"/>',
  };

  const MENU_ALUMNO = [
    { pagina: 'inicio.html', texto: 'Inicio', icono: 'home' },
    { pagina: 'horario.html', texto: 'Horario', icono: 'clock' },
    { pagina: 'calendario.html', texto: 'Calendario', icono: 'calendar' },
    { pagina: 'tareas.html', texto: 'Tareas pendientes', icono: 'tasks' },
    { pagina: 'clases.html', texto: 'Clases', icono: 'cap' },
    { pagina: 'calificaciones.html', texto: 'Calificaciones', icono: 'chart' },
    { pagina: 'biblioteca.html', texto: 'Biblioteca', icono: 'library' },
    {
      pagina: 'comunicacion.html',
      texto: 'Comunicación',
      icono: 'messages',
      contador: 2,
    },
  ];

  const MENU_PROFESOR = [
    { pagina: 'inicio.html', texto: 'Inicio', icono: 'home' },
    { texto: 'Mis cursos', icono: 'cap', deshabilitado: true },
    { texto: 'Tareas y entregas', icono: 'tasks', deshabilitado: true },
    { texto: 'Biblioteca', icono: 'library', deshabilitado: true },
    { texto: 'Mensajes', icono: 'messages', deshabilitado: true },
  ];

  /**
   * Construye un icono SVG inline con trazos propios para no depender de
   * los <symbol> de cada página.
   *
   * @param {string} nombre
   * @param {string} clase
   * @returns {string}
   */
  function icono(nombre, clase) {
    const dibujo = ICONOS[nombre];
    if (!dibujo) return '';

    return `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${dibujo}</svg>`;
  }

  /** Nombre del archivo actual, por ejemplo "calificaciones.html". */
  function paginaActual() {
    const archivo = window.location.pathname.split('/').pop();
    return archivo || 'inicio.html';
  }

  /** Ruta al login según la profundidad de la vista. */
  function urlLogin() {
    return window.location.pathname.includes('/Templates/')
      ? '../../index.html'
      : './index.html';
  }

  function esPortalProfesor(role) {
    return (
      role === 'teacher' ||
      window.location.pathname.includes('/Templates/Profesores/')
    );
  }

  /**
   * Genera un enlace de navegación. Los elementos deshabilitados se renderizan
   * como <span> para que no naveguen ni reciban foco.
   */
  function enlaceMenu(item, actual) {
    const activo = Boolean(item.pagina && item.pagina === actual);
    const clases = ['nav-link'];

    if (activo) clases.push('active');
    if (item.deshabilitado) clases.push('is-disabled');

    const atributos = [`class="${clases.join(' ')}"`];
    if (item.pagina) atributos.push(`href="${item.pagina}"`);
    if (activo) atributos.push('aria-current="page"');
    if (item.deshabilitado) atributos.push('aria-disabled="true"');

    const contador = item.contador
      ? `<span class="message-count" aria-label="${item.contador} mensajes nuevos">${item.contador}</span>`
      : '';

    const contenido = `${icono(item.icono, 'nav-icon')}<span>${item.texto}</span>${contador}`;

    return item.deshabilitado
      ? `<span ${atributos.join(' ')}>${contenido}</span>`
      : `<a ${atributos.join(' ')}>${contenido}</a>`;
  }

  function ayudaHtml(actual) {
    const destino =
      actual === 'comunicacion.html' ? '#conversation' : 'comunicacion.html';

    return `
      <section class="help-card" aria-labelledby="sidebar-help-title">
        ${icono('help', 'nav-icon')}
        <h2 id="sidebar-help-title">¿Necesitas ayuda?</h2>
        <p>Resuelve tus dudas con el equipo de orientación.</p>
        <a href="${destino}">Centro de ayuda ↗</a>
      </section>
    `;
  }

  function cerrarSesionHtml() {
    return `<a class="nav-link logout" href="${urlLogin()}">${icono('logout', 'nav-icon')}<span>Cerrar sesión</span></a>`;
  }

  /**
   * Ajusta el menú al alto real de la ventana.
   *
   * Si la navegación no cabe, primero reduce el alto de los enlaces
   * (`sidebar--tight`). Si aun así no cabe, oculta la tarjeta de ayuda
   * (`sidebar--compact`). En ambos casos el bloque de cerrar sesión
   * permanece anclado al pie y la navegación conserva su propio scroll.
   */
  function ajustarMenu(sidebar) {
    const navigation = sidebar.querySelector('.navigation');
    if (!navigation) return;

    sidebar.classList.remove('sidebar--tight', 'sidebar--compact');
    void navigation.offsetHeight;

    if (navigation.scrollHeight > navigation.clientHeight + 1) {
      sidebar.classList.add('sidebar--tight');
      void navigation.offsetHeight;
    }

    if (navigation.scrollHeight > navigation.clientHeight + 1) {
      sidebar.classList.add('sidebar--compact');
    }
  }

  let ajusteTimer = 0;

  function programarAjuste(sidebar) {
    window.clearTimeout(ajusteTimer);
    ajusteTimer = window.setTimeout(() => ajustarMenu(sidebar), 120);
  }

  function render() {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;

    const role =
      window.SeleriumSession && typeof SeleriumSession.getRole === 'function'
        ? SeleriumSession.getRole()
        : '';
    const profesor = esPortalProfesor(role);
    const actual = paginaActual();
    const menu = profesor ? MENU_PROFESOR : MENU_ALUMNO;
    const app = sidebar.closest('.app');

    sidebar.classList.add('sidebar--canonica');
    sidebar.setAttribute('aria-label', 'Navegación principal');
    if (app) app.classList.add('app--nav-canonica');

    sidebar.innerHTML = `
      <a class="brand" href="inicio.html" aria-label="Selerium, inicio">
        <span class="brand-mark">${icono('book', 'nav-icon')}</span>
        Selerium
      </a>

      <div class="school">
        <strong>Colegio Horizonte</strong>
        <p>Bachillerato · Curso 2026–27</p>
      </div>

      <nav class="navigation" aria-label="Menú principal">
        ${menu.map((item) => enlaceMenu(item, actual)).join('')}
      </nav>

      <div class="sidebar-bottom">
        ${profesor ? '' : ayudaHtml(actual)}
        ${cerrarSesionHtml()}
      </div>
    `;

    ajustarMenu(sidebar);
    window.addEventListener('resize', () => programarAjuste(sidebar));
    window.addEventListener('load', () => ajustarMenu(sidebar), { once: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => ajustarMenu(sidebar)).catch(() => {});
    }
  }

  if (document.querySelector('.sidebar')) {
    render();
  } else {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  }
})();
