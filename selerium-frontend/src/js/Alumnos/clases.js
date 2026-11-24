// src/js/Alumnos/clases.js
/**
 * Vista "Mis clases".
 *
 * Consume GET /api/cursos. El backend devuelve únicamente los cursos en los
 * que el alumno autenticado está inscrito. Las tarjetas se construyen con
 * datos reales; las favoritas siguen siendo locales a esta página.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const list = document.getElementById('classes-list');
  const count = document.getElementById('classes-count');
  const tabs = Array.from(document.querySelectorAll('[data-view]'));

  if (!list) return;

  const favoritos = new Set();
  const portadas = ['math', 'biology', 'history', 'literature', 'english'];
  let cursos = [];
  let vista = 'all';

  function mostrarMensaje(texto, esError) {
    list.innerHTML = '';
    list.setAttribute('aria-busy', 'false');

    const mensaje = document.createElement('p');
    mensaje.className = 'note';
    mensaje.setAttribute('role', 'status');
    mensaje.textContent = texto;
    if (esError) mensaje.style.color = 'var(--morado)';
    list.appendChild(mensaje);
  }

  function aplicarEstiloTarjeta(card, indice) {
    const variantes = [
      null,
      { accent: 'var(--morado)', tint: 'var(--morado-claro)' },
      { accent: 'var(--dorado-oscuro)', tint: 'var(--dorado-claro)' },
      { accent: 'var(--morado)', tint: 'var(--morado-claro)' },
      { accent: 'var(--azul)', tint: 'var(--azul-claro)' },
    ];
    const estilo = variantes[indice % variantes.length];
    if (!estilo) return;

    card.style.setProperty('--accent', estilo.accent);
    card.style.setProperty('--tint', estilo.tint);
  }

  function crearTarjeta(curso, indice) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.courseId = curso.id;
    aplicarEstiloTarjeta(card, indice);

    const cover = document.createElement('div');
    cover.className = `cover ${portadas[indice % portadas.length]}`;

    const bookmark = document.createElement('button');
    bookmark.type = 'button';
    bookmark.className = 'bookmark';
    bookmark.setAttribute('aria-label', `Guardar ${curso.name || 'curso'} como favorita`);
    bookmark.setAttribute('aria-pressed', String(favoritos.has(curso.id)));
    bookmark.textContent = favoritos.has(curso.id) ? '★' : '☆';

    bookmark.addEventListener('click', () => {
      if (favoritos.has(curso.id)) {
        favoritos.delete(curso.id);
      } else {
        favoritos.add(curso.id);
      }

      const activa = favoritos.has(curso.id);
      bookmark.setAttribute('aria-pressed', String(activa));
      bookmark.textContent = activa ? '★' : '☆';
      refrescarVista();
    });

    cover.appendChild(bookmark);

    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('h2');
    title.textContent = curso.name || 'Curso sin nombre';

    const description = document.createElement('p');
    description.className = 'unit';
    description.textContent = curso.description || 'Sin descripción disponible.';

    const teacher = document.createElement('div');
    teacher.className = 'teacher';

    const teacherAvatar = document.createElement('span');
    teacherAvatar.className = 'avatar';
    teacherAvatar.textContent = SeleriumUI.initials(curso.teacherName || 'Profesor');

    teacher.appendChild(teacherAvatar);
    teacher.appendChild(document.createTextNode(curso.teacherName || 'Profesor por asignar'));

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const info = document.createElement('p');
    info.textContent = 'Curso activo';
    const detail = document.createElement('small');
    detail.textContent = curso.teacherName
      ? `Profesor: ${curso.teacherName}`
      : 'Profesor por asignar';
    info.appendChild(detail);

    const open = document.createElement('a');
    open.className = 'open';
    open.href = `biblioteca.html?courseId=${encodeURIComponent(curso.id)}`;
    open.setAttribute('aria-label', `Ver recursos de ${curso.name || 'este curso'}`);
    open.textContent = '↗';

    footer.append(info, open);
    body.append(title, description, teacher, footer);
    card.append(cover, body);

    return card;
  }

  function crearTarjetaTutoria() {
    const article = document.createElement('article');
    article.className = 'tutoring';
    article.innerHTML = [
      '<span class="tutoring-icon" aria-hidden="true">☏</span>',
      '<h2>Aprender también es preguntar.</h2>',
      '<p>Tus profesores te acompañan. Comparte tus dudas sobre los contenidos o solicita una tutoría individual.</p>',
      '<small>ACOMPAÑAMIENTO ACADÉMICO</small>',
      '<strong>Habla con tu profesor desde Comunicación.</strong>',
      '<a class="button" href="comunicacion.html">Hablar con un profesor →</a>',
    ].join('');
    return article;
  }

  function refrescarVista() {
    const cards = Array.from(list.querySelectorAll('.card[data-course-id]'));
    const tutoring = list.querySelector('.tutoring');
    let visibles = 0;

    cards.forEach((card) => {
      const oculta = vista === 'favorites' && !favoritos.has(card.dataset.courseId);
      card.hidden = oculta;
      if (!oculta) visibles += 1;
    });

    if (tutoring) tutoring.hidden = vista === 'favorites' && visibles === 0;

    const vacio = list.querySelector('[data-empty-favorites]');
    if (vacio) vacio.remove();

    if (vista === 'favorites' && visibles === 0 && cursos.length > 0) {
      const mensaje = document.createElement('p');
      mensaje.className = 'note';
      mensaje.dataset.emptyFavorites = 'true';
      mensaje.setAttribute('role', 'status');
      mensaje.textContent = 'Todavía no tienes clases favoritas. Marca una estrella en Todas las clases.';
      list.prepend(mensaje);
    }
  }

  function renderizar() {
    list.innerHTML = '';
    list.setAttribute('aria-busy', 'false');
    if (count) count.textContent = String(cursos.length);

    if (cursos.length === 0) {
      mostrarMensaje('No tienes cursos inscritos todavía. Pide a tu profesor o a coordinación que te inscriba en una clase.');
      return;
    }

    cursos.forEach((curso, indice) => {
      list.appendChild(crearTarjeta(curso, indice));
    });

    list.appendChild(crearTarjetaTutoria());
    refrescarVista();
  }

  // Las pestañas deben responder aunque los datos tarden en llegar.
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      vista = tab.dataset.view || 'all';
      tabs.forEach((item) => {
        const activo = item === tab;
        item.classList.toggle('active', activo);
        item.setAttribute('aria-pressed', String(activo));
      });
      refrescarVista();
    });
  });

  // Espera a que auth-guard valide el token contra /api/auth/me.
  if (window.SeleriumAuthReady) {
    const user = await window.SeleriumAuthReady;
    if (!user) return;
  }

  try {
    const respuesta = await SeleriumAPI.getCursos();
    cursos = Array.isArray(respuesta.data) ? respuesta.data : [];
    renderizar();
  } catch (error) {
    mostrarMensaje(error.message || 'No se pudieron cargar tus clases.', true);
  }
});
