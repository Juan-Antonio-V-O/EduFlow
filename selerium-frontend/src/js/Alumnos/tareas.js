// src/js/Alumnos/tareas.js
/**
 * Vista "Tareas pendientes".
 *
 * Consume:
 *  - GET /api/tareas
 *  - GET /api/tareas/:id  (incluye miEntrega)
 *  - POST /api/tareas/entregar (multipart: tareaId + archivo)
 *
 * El alumno sale del JWT; el frontend nunca envía alumnoId.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const MAX_FILE_SIZE = 10 * 1024 * 1024;

  const els = {
    taskItems: document.getElementById('task-items'),
    tasksTip: document.getElementById('tasks-tip'),
    statPending: document.getElementById('stat-pending'),
    statGraded: document.getElementById('stat-graded'),
    statSubmitted: document.getElementById('stat-submitted'),
    pendingCount: document.getElementById('pending-count'),
    submittedCount: document.getElementById('submitted-count'),
    courseFilterLabel: document.getElementById('course-filter-label'),
    detailCourse: document.getElementById('detail-course'),
    detailTitle: document.getElementById('detail-title'),
    detailByline: document.getElementById('detail-byline'),
    detailDeadline: document.getElementById('detail-deadline'),
    detailDescription: document.getElementById('detail-description'),
    taskAttachment: document.getElementById('task-attachment'),
    attachmentLink: document.getElementById('attachment-link'),
    submissionInfo: document.getElementById('submission-info'),
    submissionLink: document.getElementById('submission-link'),
    submissionMeta: document.getElementById('submission-meta'),
    feedback: document.getElementById('feedback'),
    uploadBox: document.getElementById('upload-box'),
    taskActions: document.getElementById('task-actions'),
    fileInput: document.getElementById('delivery-file'),
    deliver: document.getElementById('deliver'),
    status: document.getElementById('status'),
  };

  if (!els.taskItems) return;

  const state = {
    tasks: [],
    selectedId: null,
    detail: null,
    file: null,
  };

  function setText(element, value) {
    if (element) element.textContent = value === undefined || value === null ? '' : String(value);
  }

  function setStatus(message, type) {
    if (!els.status) return;
    els.status.textContent = message || '';
    els.status.dataset.state = type || '';
    els.status.style.color = type === 'error' ? 'var(--morado)' : '';
  }

  function estadoTarea(task) {
    const status = task.submissionStatus;

    if (status === 'graded' || task.grade !== null && task.grade !== undefined) {
      return { label: 'Calificada', className: 'purple' };
    }
    if (status === 'late') {
      return { label: 'Entregada tarde', className: 'gold' };
    }
    if (status === 'submitted') {
      return { label: 'Entregada', className: 'blue' };
    }
    if (status === 'overdue') {
      return { label: 'Vencida', className: 'gold' };
    }
    return { label: 'Pendiente', className: 'blue' };
  }

  function formatoBytes(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function renderizarEstadisticas() {
    const pendientes = state.tasks.filter(
      (task) => task.submissionStatus === 'pending' || task.submissionStatus === 'overdue'
    );
    const entregadas = state.tasks.filter(
      (task) => ['submitted', 'late', 'graded'].includes(task.submissionStatus)
    );
    const calificadas = state.tasks.filter(
      (task) => task.submissionStatus === 'graded'
    );

    setText(els.statPending, String(pendientes.length).padStart(2, '0'));
    setText(els.statGraded, String(calificadas.length).padStart(2, '0'));
    setText(els.statSubmitted, String(entregadas.length).padStart(2, '0'));
    setText(els.pendingCount, `Pendientes (${pendientes.length})`);
    setText(els.submittedCount, `Entregadas (${entregadas.length})`);
  }

  function renderizarLista() {
    els.taskItems.innerHTML = '';

    if (state.tasks.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'note';
      empty.setAttribute('role', 'status');
      empty.style.padding = '20px';
      empty.textContent = 'No tienes tareas asignadas por ahora. Cuando tu profesor cree una, aparecerá aquí.';
      els.taskItems.appendChild(empty);

      if (els.tasksTip) {
        els.tasksTip.textContent = 'No hay tareas pendientes. Revisa más tarde o consulta con tu profesor.';
      }
      els.taskItems.setAttribute('aria-busy', 'false');
      return;
    }

    if (els.tasksTip) {
      els.tasksTip.textContent = 'Empieza por lo más próximo. Puedes enviar una consulta al profesor si necesitas orientación.';
    }

    const fragment = document.createDocumentFragment();

    state.tasks.forEach((task) => {
      const estado = estadoTarea(task);
      const article = document.createElement('article');
      article.className = `task${task.id === state.selectedId ? ' selected' : ''}`;
      article.dataset.taskId = task.id;
      article.tabIndex = 0;
      article.setAttribute('role', 'button');
      article.setAttribute('aria-label', `${task.title || 'Tarea'}, ${task.courseName || 'curso'}, ${estado.label}`);

      const icon = document.createElement('span');
      icon.className = `file-icon ${estado.className}`;
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '▤';

      const data = document.createElement('div');
      data.className = 'task-data';

      const title = document.createElement('h2');
      title.textContent = task.title || 'Tarea sin título';

      const course = document.createElement('p');
      course.className = 'course';
      const courseName = document.createElement('span');
      courseName.className = 'course-name';
      courseName.textContent = task.courseName || 'Curso';
      const nota = task.grade !== null && task.grade !== undefined
        ? ` · Nota ${task.grade}${task.maxScore ? `/${task.maxScore}` : ''}`
        : '';
      course.append(courseName, nota);

      const due = document.createElement('p');
      due.className = 'due';
      due.textContent = task.dueDate
        ? `Entrega: ${SeleriumUI.formatDateTime(task.dueDate)}`
        : 'Sin fecha límite';

      data.append(title, course, due);

      const badge = document.createElement('span');
      badge.className = `badge ${estado.className}`;
      badge.textContent = estado.label;

      article.append(icon, data, badge);
      fragment.appendChild(article);
    });

    els.taskItems.appendChild(fragment);
    els.taskItems.setAttribute('aria-busy', 'false');
  }

  function renderizarDetalle(task) {
    state.detail = task || null;

    if (!task) {
      setText(els.detailCourse, 'Curso');
      setText(els.detailTitle, 'Selecciona una tarea');
      setText(els.detailByline, '');
      setText(els.detailDeadline, '—');
      setText(els.detailDescription, 'Selecciona una tarea de la lista para ver sus instrucciones.');
      els.taskAttachment.hidden = true;
      els.submissionInfo.hidden = true;
      els.feedback.hidden = true;
      els.uploadBox.hidden = true;
      els.taskActions.hidden = true;
      els.deliver.disabled = true;
      return;
    }

    const entrega = task.miEntrega || null;

    setText(els.detailCourse, task.courseName || 'Curso');
    setText(els.detailTitle, task.title || 'Tarea sin título');

    const byline = [];
    if (task.teacherName) byline.push(`Asignada por ${task.teacherName}`);
    if (task.createdAt) byline.push(SeleriumUI.formatDate(task.createdAt));
    setText(els.detailByline, byline.join(' · '));

    setText(
      els.detailDeadline,
      task.dueDate ? SeleriumUI.formatDateTime(task.dueDate) : 'Sin fecha límite'
    );
    setText(els.detailDescription, task.description || 'Sin instrucciones adicionales.');

    if (task.attachmentUrl) {
      els.attachmentLink.href = task.attachmentUrl;
      els.attachmentLink.textContent = 'Abrir material adjunto';
      els.taskAttachment.hidden = false;
    } else {
      els.taskAttachment.hidden = true;
    }

    if (entrega) {
      els.submissionInfo.hidden = false;
      els.submissionLink.textContent = entrega.fileName || 'Ver mi entrega';

      if (entrega.fileUrl) {
        els.submissionLink.href = entrega.fileUrl;
        els.submissionLink.removeAttribute('aria-disabled');
      } else {
        els.submissionLink.removeAttribute('href');
        els.submissionLink.setAttribute('aria-disabled', 'true');
      }

      const meta = [];
      if (entrega.submittedAt) meta.push(`Entregada el ${SeleriumUI.formatDateTime(entrega.submittedAt)}`);
      if (entrega.isLate) meta.push('Fuera de plazo');
      if (entrega.grade !== null && entrega.grade !== undefined) {
        meta.push(`Calificación: ${entrega.grade}${task.maxScore ? `/${task.maxScore}` : ''}`);
      } else {
        meta.push('Pendiente de calificación');
      }
      setText(els.submissionMeta, meta.join(' · '));
    } else {
      els.submissionInfo.hidden = true;
    }

    if (entrega && (entrega.grade !== null && entrega.grade !== undefined || entrega.feedback)) {
      const partes = [];
      if (entrega.grade !== null && entrega.grade !== undefined) {
        partes.push(`Calificación: ${entrega.grade}${task.maxScore ? `/${task.maxScore}` : ''}`);
      }
      if (entrega.feedback) partes.push(entrega.feedback);
      if (entrega.isLate) partes.push('La entrega se registró fuera de plazo.');
      els.feedback.textContent = partes.join(' · ');
      els.feedback.hidden = false;
    } else {
      els.feedback.textContent = '';
      els.feedback.hidden = true;
    }

    els.uploadBox.hidden = false;
    els.taskActions.hidden = false;
    els.deliver.disabled = !state.file;
    els.deliver.textContent = entrega ? 'Reenviar entrega' : 'Entregar tarea';
  }

  async function seleccionarTarea(tareaId) {
    if (!tareaId) return;

    if (state.selectedId !== tareaId) {
      state.file = null;
      if (els.fileInput) els.fileInput.value = '';
      setStatus('');
    }

    state.selectedId = tareaId;
    const resumen = state.tasks.find((task) => task.id === tareaId) || null;

    renderizarLista();
    renderizarDetalle(resumen);

    try {
      const respuesta = await SeleriumAPI.getTarea(tareaId);
      if (state.selectedId === tareaId) {
        renderizarDetalle(respuesta.data);
      }
    } catch (error) {
      if (state.selectedId === tareaId) {
        setStatus(error.message || 'No se pudo cargar el detalle de la tarea.', true);
      }
    }
  }

  async function recargarTareas(tareaSeleccionada) {
    els.taskItems.setAttribute('aria-busy', 'true');
    const respuesta = await SeleriumAPI.getTareas();
    state.tasks = Array.isArray(respuesta.data) ? respuesta.data : [];
    renderizarEstadisticas();
    renderizarLista();

    if (state.tasks.length === 0) {
      state.selectedId = null;
      renderizarDetalle(null);
      return;
    }

    const id = state.tasks.some((task) => task.id === tareaSeleccionada)
      ? tareaSeleccionada
      : state.tasks[0].id;

    await seleccionarTarea(id);
  }

  async function entregarTarea() {
    if (!state.selectedId) {
      setStatus('Selecciona una tarea antes de entregar.', true);
      return;
    }

    if (!state.file) {
      setStatus('Selecciona un archivo antes de entregar.', true);
      return;
    }

    if (state.detail && state.detail.miEntrega) {
      const mensaje =
        'Ya tienes una entrega para esta tarea. Si reenvías, se reemplazará el archivo y se borrará la calificación anterior. ¿Continuar?';

      const continuar = window.SeleriumUI
        ? await window.SeleriumUI.confirm(mensaje, {
            title: 'Reemplazar entrega',
            confirmText: 'Reenviar entrega',
            cancelText: 'Cancelar',
            danger: true,
          })
        : window.confirm(mensaje);

      if (!continuar) return;
    }

    const tareaId = state.selectedId;
    setStatus('Subiendo archivo...');

    if (window.SeleriumUI) {
      window.SeleriumUI.setButtonLoading(els.deliver, true, 'Enviando…');
    } else {
      els.deliver.disabled = true;
      els.deliver.textContent = 'Enviando...';
    }

    try {
      const respuesta = await SeleriumAPI.entregarTarea(tareaId, state.file);
      state.file = null;
      if (els.fileInput) els.fileInput.value = '';

      const mensajeExito = respuesta.message || 'Tarea entregada correctamente.';
      setStatus(mensajeExito);
      if (window.SeleriumUI) {
        window.SeleriumUI.toast(mensajeExito, { type: 'success' });
        window.SeleriumUI.setButtonLoading(els.deliver, false);
      }

      await recargarTareas(tareaId);
    } catch (error) {
      setStatus(error.message || 'No se pudo entregar la tarea.', true);

      if (window.SeleriumUI) {
        window.SeleriumUI.setButtonLoading(els.deliver, false);
      } else {
        els.deliver.disabled = !state.file;
        els.deliver.textContent = 'Entregar tarea';
      }

      els.deliver.disabled = !state.file;
    }
  }

  // Eventos de la lista.
  els.taskItems.addEventListener('click', (event) => {
    const article = event.target.closest('.task[data-task-id]');
    if (article) seleccionarTarea(article.dataset.taskId);
  });

  els.taskItems.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const article = event.target.closest('.task[data-task-id]');
    if (!article) return;
    event.preventDefault();
    seleccionarTarea(article.dataset.taskId);
  });

  // Eventos de archivo y entrega.
  if (els.fileInput) {
    els.fileInput.addEventListener('change', () => {
      const file = els.fileInput.files && els.fileInput.files[0];

      if (!file) {
        state.file = null;
        els.deliver.disabled = true;
        setStatus('');
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        state.file = null;
        els.fileInput.value = '';
        els.deliver.disabled = true;
        setStatus('El archivo supera el máximo permitido de 10 MB.', true);
        return;
      }

      state.file = file;
      els.deliver.disabled = false;
      setStatus(`Archivo seleccionado: ${file.name} (${formatoBytes(file.size)}).`);
    });
  }

  if (els.deliver) {
    els.deliver.addEventListener('click', entregarTarea);
  }

  // Espera a que auth-guard valide el token.
  if (window.SeleriumAuthReady) {
    const user = await window.SeleriumAuthReady;
    if (!user) return;
  }

  try {
    await recargarTareas(null);
  } catch (error) {
    setText(els.taskItems, '');
    els.taskItems.setAttribute('aria-busy', 'false');

    const mensaje = document.createElement('p');
    mensaje.className = 'note';
    mensaje.style.padding = '20px';
    mensaje.setAttribute('role', 'status');
    mensaje.textContent = error.message || 'No se pudieron cargar las tareas.';
    els.taskItems.appendChild(mensaje);
    renderizarDetalle(null);
    setStatus(error.message || 'No se pudieron cargar las tareas.', true);
  }
});
