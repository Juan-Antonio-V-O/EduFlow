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
  /** Ruta a los recursos (imágenes) según la profundidad de la vista. */
  function urlAsset(ruta) {
    return window.location.pathname.includes('/Templates/')
      ? '../../' + ruta
      : './' + ruta;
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

    const atributos = [
      `class="${clases.join(' ')}"`,
      `data-label="${item.texto}"`,
    ];
    if (item.pagina) atributos.push(`href="${item.pagina}"`);
    if (activo) atributos.push('aria-current="page"');
    if (item.deshabilitado) atributos.push('aria-disabled="true"');

    const contador = item.contador
      ? `<span class="message-count" aria-label="${item.contador} mensajes nuevos">${item.contador}</span>`
      : '';

    const contenido = `${icono(item.icono, 'nav-icon')}<span class="nav-label">${item.texto}</span>${contador}`;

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
    return `<a class="nav-link logout" href="${urlLogin()}" data-label="Cerrar sesión">${icono('logout', 'nav-icon')}<span class="nav-label">Cerrar sesión</span></a>`;
  }

  /** Mismo punto de corte que navigation.css para el menú deslizante. */
  const mediaDrawer = window.matchMedia(
    '(max-width: 900px), (max-height: 520px)'
  );

  function esDrawer() {
    return mediaDrawer.matches;
  }

  /** Elementos visibles y enfocables dentro del menú. */
  function enfocables(sidebar) {
    return Array.from(
      sidebar.querySelectorAll('a[href], button:not([disabled])')
    ).filter((el) => el.getClientRects().length > 0);
  }

  /**
   * Prepara el botón hamburguesa del topbar, el fondo oscuro y el cierre del
   * menú. En escritorio todo queda oculto por CSS y el sidebar sigue visible.
   */
  function iniciarDrawer(sidebar) {
    const topbar = document.querySelector('.topbar');
    const toggle = topbar && topbar.querySelector('[data-menu-toggle]');
    const overlay = document.querySelector('[data-sidebar-overlay]');
    const closeButton = sidebar.querySelector('[data-sidebar-close]');
    let ultimoFoco = null;

    if (!toggle || !overlay || !closeButton) return;

    function abrir() {
      if (!esDrawer() || sidebar.classList.contains('sidebar--open')) return;

      ultimoFoco = document.activeElement;
      sidebar.classList.add('sidebar--open');
      sidebar.setAttribute('role', 'dialog');
      sidebar.setAttribute('aria-modal', 'true');
      overlay.classList.add('sidebar-overlay--visible');
      overlay.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Cerrar menú');
      document.body.classList.add('sidebar-open');
      document.documentElement.classList.add('sidebar-open');
      closeButton.focus({ preventScroll: true });
    }

    function cerrar({ devolverFoco = true } = {}) {
      if (!sidebar.classList.contains('sidebar--open')) return;

      sidebar.classList.remove('sidebar--open');
      sidebar.removeAttribute('role');
      sidebar.removeAttribute('aria-modal');
      overlay.classList.remove('sidebar-overlay--visible');
      overlay.setAttribute('aria-hidden', 'true');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menú');
      document.body.classList.remove('sidebar-open');
      document.documentElement.classList.remove('sidebar-open');

      if (devolverFoco && ultimoFoco && document.contains(ultimoFoco)) {
        ultimoFoco.focus({ preventScroll: true });
      }
      ultimoFoco = null;
    }

    toggle.addEventListener('click', () => {
      if (sidebar.classList.contains('sidebar--open')) {
        cerrar();
      } else {
        abrir();
      }
    });

    overlay.addEventListener('click', () => cerrar());
    closeButton.addEventListener('click', () => cerrar());

    // Al elegir una sección el menú se guarda antes de navegar.
    sidebar.addEventListener('click', (event) => {
      const enlace = event.target.closest('a[href]');
      if (enlace && !enlace.classList.contains('is-disabled')) {
        cerrar({ devolverFoco: false });
      }
    });

    document.addEventListener('keydown', (event) => {
      if (!sidebar.classList.contains('sidebar--open')) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        cerrar();
        return;
      }

      if (event.key !== 'Tab') return;

      const lista = enfocables(sidebar);
      if (!lista.length) return;

      const primero = lista[0];
      const ultimo = lista[lista.length - 1];

      if (event.shiftKey && document.activeElement === primero) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primero.focus();
      }
    });

    // Si se pasa de móvil a escritorio con el menú abierto, se restaura todo.
    const alCambiarModo = (event) => {
      if (!event.matches) {
        cerrar({ devolverFoco: false });
      }
    };

    if (typeof mediaDrawer.addEventListener === 'function') {
      mediaDrawer.addEventListener('change', alCambiarModo);
    } else if (typeof mediaDrawer.addListener === 'function') {
      mediaDrawer.addListener(alCambiarModo);
    }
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
    if (sidebar.classList.contains('sidebar--collapsed')) return;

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

  // -----------------------------------------------------------------
  // Menú compacto de escritorio
  // -----------------------------------------------------------------
  const COLAPSO_KEY = 'selerium:sidebar-collapsed';

  function leerPreferenciaColapso() {
    try {
      return window.localStorage.getItem(COLAPSO_KEY) === '1';
    } catch (error) {
      return false;
    }
  }

  function guardarPreferenciaColapso(colapsado) {
    try {
      window.localStorage.setItem(COLAPSO_KEY, colapsado ? '1' : '0');
    } catch (error) {
      // Sin localStorage el menú sigue funcionando, solo no recuerda el estado.
    }
  }

  function aplicarColapso(sidebar, colapsado) {
    const app = sidebar.closest('.app');
    const toggle = sidebar.querySelector('[data-sidebar-collapse]');
    const brand = sidebar.querySelector('.brand');

    if (colapsado) {
      // Los ajustes por altura no aplican al modo compacto de iconos.
      sidebar.classList.remove('sidebar--tight', 'sidebar--compact');
    }

    sidebar.classList.toggle('sidebar--collapsed', colapsado);
    if (app) app.classList.toggle('app--nav-collapsed', colapsado);

    if (toggle) {
      toggle.setAttribute('aria-expanded', String(!colapsado));
      toggle.setAttribute('aria-label', colapsado ? 'Expandir menú' : 'Contraer menú');
      toggle.title = colapsado ? 'Expandir menú' : 'Contraer menú';
    }

    if (brand) {
      if (colapsado) {
        brand.title = 'Selerium';
      } else {
        brand.removeAttribute('title');
      }
    }

    sidebar.querySelectorAll('.nav-link[data-label]').forEach((link) => {
      if (colapsado) {
        link.title = link.dataset.label;
      } else {
        link.removeAttribute('title');
      }
    });

    if (!colapsado) ajustarMenu(sidebar);
  }

  function iniciarColapso(sidebar) {
    const toggle = sidebar.querySelector('[data-sidebar-collapse]');
    if (!toggle) return;

    toggle.addEventListener('click', () => {
      if (esDrawer()) return;

      const colapsado = !sidebar.classList.contains('sidebar--collapsed');
      guardarPreferenciaColapso(colapsado);
      aplicarColapso(sidebar, colapsado);
    });

    const sincronizarConVentana = () => {
      if (esDrawer()) {
        const app = sidebar.closest('.app');
        const brand = sidebar.querySelector('.brand');

        sidebar.classList.remove('sidebar--collapsed');
        if (app) app.classList.remove('app--nav-collapsed');

        sidebar.querySelectorAll('.nav-link[data-label]').forEach((link) => {
          link.removeAttribute('title');
        });
        if (brand) brand.removeAttribute('title');
        return;
      }

      aplicarColapso(sidebar, leerPreferenciaColapso());
    };

    sincronizarConVentana();

    if (typeof mediaDrawer.addEventListener === 'function') {
      mediaDrawer.addEventListener('change', sincronizarConVentana);
    } else if (typeof mediaDrawer.addListener === 'function') {
      mediaDrawer.addListener(sincronizarConVentana);
    }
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
    const topbar = document.querySelector('.topbar');

    sidebar.classList.add('sidebar--canonica');
    sidebar.id = 'sidebar-navigation';
    sidebar.setAttribute('aria-label', 'Navegación principal');
    if (app) app.classList.add('app--nav-canonica');

    // Botón que abre el menú en móvil. En escritorio lo oculta navigation.css.
    if (topbar && !topbar.querySelector('[data-menu-toggle]')) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'menu-toggle';
      toggle.setAttribute('data-menu-toggle', '');
      toggle.setAttribute('aria-label', 'Abrir menú');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', 'sidebar-navigation');
      toggle.innerHTML =
        '<span class="menu-toggle-icon" aria-hidden="true"><span></span><span></span><span></span></span>';
      topbar.prepend(toggle);
    }

    // Capa que oscurece el contenido y cierra el menú al tocarla.
    if (!document.querySelector('[data-sidebar-overlay]')) {
      const overlay = document.createElement('div');
      overlay.className = 'sidebar-overlay';
      overlay.setAttribute('data-sidebar-overlay', '');
      overlay.setAttribute('aria-hidden', 'true');
      document.body.appendChild(overlay);
    }

    sidebar.innerHTML = `
      <div class="sidebar-head">
        <a class="brand" href="inicio.html" aria-label="Selerium, inicio">
          <span class="brand-mark">
          <img src="${urlAsset('./public/assets/css.png')}" alt="Logo Selerium" style="height: 100%; width: 100%; padding: 6px; object-fit: contain; box-sizing: border-box;">
          </span>
          <span class="brand-text">Selerium</span>
        </a>
        <button class="sidebar-collapse" type="button" data-sidebar-collapse aria-label="Contraer menú" aria-expanded="true" title="Contraer menú">
          <svg class="sidebar-collapse-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m15 6-6 6 6 6"/>
          </svg>
        </button>
        <button class="sidebar-close" type="button" data-sidebar-close aria-label="Cerrar menú">
          <svg class="sidebar-close-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m6 6 12 12M18 6 6 18"/>
          </svg>
        </button>
      </div>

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

    iniciarDrawer(sidebar);
    iniciarColapso(sidebar);
    ajustarMenu(sidebar);
    window.addEventListener('resize', () => programarAjuste(sidebar));
    window.addEventListener('load', () => ajustarMenu(sidebar), { once: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => ajustarMenu(sidebar)).catch(() => { });
    }
  }

  if (document.querySelector('.sidebar')) {
    render();
  } else {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  }
})();
