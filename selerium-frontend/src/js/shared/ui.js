// src/js/shared/ui.js
/**
 * Utilidades compartidas por todas las vistas conectadas.
 *
 * Además de los formateadores, centraliza la capa de interfaz:
 * notificaciones (toasts), diálogo de confirmación, estado de carga
 * en botones y comportamiento accesible de los modales existentes.
 *
 * No depende de frameworks ni de un bundler.
 */
(function () {
  'use strict';

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function initials(name) {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  function toDate(value) {
    if (!value) return null;

    // Compatibilidad con timestamps de Firestore serializados como objeto.
    if (typeof value === 'object' && value._seconds) {
      return new Date(value._seconds * 1000);
    }

    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value, options) {
    const date = toDate(value);
    if (!date) return 'Sin fecha';

    return new Intl.DateTimeFormat('es-ES', options || {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  function formatDateTime(value) {
    const date = toDate(value);
    if (!date) return 'Sin fecha';

    return new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  function setStatus(element, message, type) {
    if (!element) return;
    element.textContent = message || '';
    if (type) element.dataset.state = type;
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  // -----------------------------------------------------------------
  // Identificadores únicos para etiquetas ARIA.
  // -----------------------------------------------------------------
  let idCounter = 0;

  function uniqueId(prefix) {
    idCounter += 1;
    return `${prefix}-${idCounter}`;
  }

  // -----------------------------------------------------------------
  // Toasts
  // -----------------------------------------------------------------
  let toastRegion = null;

  function ensureToastRegion() {
    if (toastRegion && document.body.contains(toastRegion)) {
      return toastRegion;
    }

    toastRegion = document.getElementById('selerium-toast-region');

    if (!toastRegion) {
      toastRegion = document.createElement('div');
      toastRegion.id = 'selerium-toast-region';
      toastRegion.className = 'toast-region';
      toastRegion.setAttribute('role', 'region');
      toastRegion.setAttribute('aria-label', 'Notificaciones');
      document.body.appendChild(toastRegion);
    }

    return toastRegion;
  }

  /**
   * Muestra una notificación breve.
   *
   * @param {string} message
   * @param {{type?: 'info'|'success'|'warning'|'error', title?: string, duration?: number}|string} [options]
   * @returns {{dismiss: Function, element: HTMLElement}}
   */
  function toast(message, options) {
    const opts = typeof options === 'string' ? { type: options } : options || {};
    const type = ['success', 'error', 'warning', 'info'].includes(opts.type)
      ? opts.type
      : 'info';
    const duration = Number.isFinite(opts.duration)
      ? opts.duration
      : type === 'error'
        ? 7000
        : 4500;
    const title = opts.title || '';
    const region = ensureToastRegion();

    const element = document.createElement('div');
    element.className = `toast toast--${type}`;
    element.dataset.type = type;
    element.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const icon = type === 'success' ? '✓' : type === 'error' ? '!' : type === 'warning' ? '!' : 'i';

    element.innerHTML = `
      <span class="toast__icon" aria-hidden="true">${icon}</span>
      <div class="toast__body">
        ${title ? `<strong class="toast__title">${escapeHtml(title)}</strong>` : ''}
        <span class="toast__message"></span>
      </div>
      <button class="toast__close" type="button" aria-label="Cerrar notificación">&times;</button>
    `;

    element.querySelector('.toast__message').textContent =
      message === undefined || message === null ? '' : String(message);

    const closeButton = element.querySelector('.toast__close');
    let timer = 0;

    function dismiss() {
      window.clearTimeout(timer);
      if (!element.isConnected || element.classList.contains('toast--leaving')) {
        return;
      }
      element.classList.add('toast--leaving');
      window.setTimeout(() => element.remove(), 220);
    }

    closeButton.addEventListener('click', dismiss);
    region.appendChild(element);

    if (duration > 0) {
      timer = window.setTimeout(dismiss, duration);
    }

    return { dismiss, element };
  }

  // -----------------------------------------------------------------
  // Diálogo de confirmación accesible
  // -----------------------------------------------------------------
  /**
   * Sustituye a window.confirm con un diálogo integrado.
   *
   * @param {string} message
   * @param {{title?: string, confirmText?: string, cancelText?: string, danger?: boolean}} [options]
   * @returns {Promise<boolean>}
   */
  function confirmDialog(message, options) {
    const opts = options || {};
    const title = opts.title || 'Confirmar acción';
    const confirmText = opts.confirmText || 'Continuar';
    const cancelText = opts.cancelText || 'Cancelar';
    const danger = Boolean(opts.danger);
    const previousFocus = document.activeElement;
    const titleId = uniqueId('confirm-title');
    const messageId = uniqueId('confirm-message');

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'confirm-overlay';
      overlay.innerHTML = `
        <div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="${titleId}" aria-describedby="${messageId}" tabindex="-1">
          <h2 id="${titleId}"></h2>
          <p id="${messageId}"></p>
          <div class="confirm-actions">
            <button type="button" class="confirm-cancel"></button>
            <button type="button" class="confirm-accept${danger ? ' confirm-accept--danger' : ''}"></button>
          </div>
        </div>
      `;

      const dialog = overlay.querySelector('.confirm-dialog');
      const titleEl = overlay.querySelector('h2');
      const messageEl = overlay.querySelector('p');
      const cancelButton = overlay.querySelector('.confirm-cancel');
      const acceptButton = overlay.querySelector('.confirm-accept');

      titleEl.textContent = title;
      messageEl.textContent = message === undefined || message === null ? '' : String(message);
      cancelButton.textContent = cancelText;
      acceptButton.textContent = confirmText;

      document.body.appendChild(overlay);
      document.body.classList.add('modal-open');
      document.documentElement.classList.add('modal-open');

      window.requestAnimationFrame(() => {
        overlay.classList.add('confirm-overlay--open');
      });

      let closed = false;

      function close(result) {
        if (closed) return;
        closed = true;

        overlay.classList.remove('confirm-overlay--open');
        document.removeEventListener('keydown', onKeydown, true);

        window.setTimeout(() => {
          overlay.remove();

          if (!document.querySelector('.confirm-overlay, .modal-overlay--open')) {
            document.body.classList.remove('modal-open');
            document.documentElement.classList.remove('modal-open');
          }

          if (
            previousFocus &&
            document.contains(previousFocus) &&
            typeof previousFocus.focus === 'function'
          ) {
            previousFocus.focus({ preventScroll: true });
          }

          resolve(result);
        }, 180);
      }

      function onKeydown(event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          close(false);
          return;
        }

        if (event.key !== 'Tab') return;

        const focusables = [cancelButton, acceptButton].filter(
          (element) => !element.disabled && element.getClientRects().length > 0
        );

        if (focusables.length === 0) {
          event.preventDefault();
          dialog.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }

      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) close(false);
      });

      cancelButton.addEventListener('click', () => close(false));
      acceptButton.addEventListener('click', () => close(true));

      document.addEventListener('keydown', onKeydown, true);

      window.requestAnimationFrame(() => {
        acceptButton.focus({ preventScroll: true });
      });
    });
  }

  // -----------------------------------------------------------------
  // Estado de carga en botones
  // -----------------------------------------------------------------
  /**
   * Cambia un botón a estado de carga conservando su HTML original.
   *
   * @param {HTMLButtonElement|null} button
   * @param {boolean} loading
   * @param {string} [label]
   */
  function setButtonLoading(button, loading, label) {
    if (!button) return;

    if (loading) {
      if (button.dataset.uiOriginalHtml === undefined) {
        button.dataset.uiOriginalHtml = button.innerHTML;
      }

      button.disabled = true;
      button.classList.add('is-loading');
      button.setAttribute('aria-busy', 'true');

      const text = label || button.dataset.loadingLabel || 'Cargando…';
      button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${escapeHtml(text)}</span>`;
      return;
    }

    button.classList.remove('is-loading');
    button.removeAttribute('aria-busy');

    if (button.dataset.uiOriginalHtml !== undefined) {
      button.innerHTML = button.dataset.uiOriginalHtml;
      delete button.dataset.uiOriginalHtml;
    }

    button.disabled = false;
  }

  // -----------------------------------------------------------------
  // Modales existentes (login y registro)
  // -----------------------------------------------------------------
  let lastModalTrigger = null;

  function focusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.getClientRects().length > 0);
  }

  function prepareModal(modal) {
    if (!modal || modal.dataset.uiModalReady === 'true') return;

    modal.dataset.uiModalReady = 'true';
    modal.setAttribute('aria-hidden', 'true');

    const content = modal.querySelector('.modal-content');
    if (!content) return;

    content.setAttribute('role', 'dialog');
    content.setAttribute('aria-modal', 'true');
    content.tabIndex = -1;

    const title = modal.querySelector('h2');
    if (title) {
      if (!title.id) title.id = uniqueId('modal-title');
      content.setAttribute('aria-labelledby', title.id);
    }
  }

  function openModal(modal, trigger) {
    if (!modal) return;

    prepareModal(modal);
    lastModalTrigger = trigger || document.activeElement;

    modal.classList.add('modal-overlay--open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    document.documentElement.classList.add('modal-open');

    const content = modal.querySelector('.modal-content');
    const focusables = content ? focusableElements(content) : [];
    const target = focusables[0] || content;

    if (target && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    }
  }

  function closeModal(modal) {
    if (!modal || !modal.classList.contains('modal-overlay--open')) return;

    modal.classList.remove('modal-overlay--open');
    modal.setAttribute('aria-hidden', 'true');

    if (!document.querySelector('.confirm-overlay, .modal-overlay--open')) {
      document.body.classList.remove('modal-open');
      document.documentElement.classList.remove('modal-open');
    }

    if (lastModalTrigger && document.contains(lastModalTrigger)) {
      lastModalTrigger.focus({ preventScroll: true });
    }
    lastModalTrigger = null;
  }

  function currentModal() {
    const modals = document.querySelectorAll('.modal-overlay--open');
    return modals.length ? modals[modals.length - 1] : null;
  }

  function initModals() {
    document.querySelectorAll('.modal-overlay').forEach(prepareModal);

    document.addEventListener('click', (event) => {
      const opener = event.target.closest('.open-modal');
      if (opener) {
        const target = document.getElementById(opener.getAttribute('data-target'));
        if (target) {
          event.preventDefault();
          openModal(target, opener);
          return;
        }
      }

      const closer = event.target.closest('.modal-close, .close-btn');
      if (closer) {
        const modal = closer.closest('.modal-overlay');
        if (modal) {
          event.preventDefault();
          closeModal(modal);
          return;
        }
      }

      if (event.target.classList.contains('modal-overlay')) {
        closeModal(event.target);
      }
    });

    document.addEventListener('keydown', (event) => {
      const modal = currentModal();
      if (!modal) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal(modal);
        return;
      }

      if (event.key !== 'Tab') return;

      const content = modal.querySelector('.modal-content');
      if (!content) return;

      const focusables = focusableElements(content);
      if (focusables.length === 0) {
        event.preventDefault();
        content.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  const api = {
    escapeHtml,
    initials,
    toDate,
    formatDate,
    formatDateTime,
    setStatus,
    prefersReducedMotion,
    toast,
    confirm: confirmDialog,
    setButtonLoading,
    openModal,
    closeModal,
    initModals,
  };

  window.SeleriumUI = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initModals, { once: true });
  } else {
    initModals();
  }
})();
