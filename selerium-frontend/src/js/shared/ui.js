// src/js/shared/ui.js
/**
 * Utilidades pequeñas compartidas por las vistas conectadas.
 * No dependen de frameworks ni de un bundler.
 */
(function () {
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

  window.SeleriumUI = {
    escapeHtml,
    initials,
    formatDate,
    formatDateTime,
    setStatus,
  };
})();
