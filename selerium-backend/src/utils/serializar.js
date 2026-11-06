// src/utils/serializar.js
/**
 * Utilidades para convertir fechas de Firestore a un formato seguro para JSON.
 *
 * Firestore devuelve objetos Timestamp (con _seconds/_nanoseconds) que el
 * frontend no puede interpretar directamente. Aquí se transforman a ISO 8601.
 */

/**
 * Convierte un valor de fecha a string ISO 8601.
 * Acepta Date, Timestamp de Firestore, número (milisegundos) o string.
 *
 * @param {*} valor
 * @returns {string|null} Fecha ISO o null si el valor no es válido.
 */
function aISO(valor) {
  if (valor === null || valor === undefined || valor === '') return null;

  // Un string ya se considera una fecha serializada.
  if (typeof valor === 'string') return valor;

  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : valor.toISOString();
  }

  if (typeof valor === 'number') {
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
  }

  // Timestamp de Firestore: expone toDate().
  if (typeof valor.toDate === 'function') {
    const fecha = valor.toDate();
    return fecha instanceof Date && !Number.isNaN(fecha.getTime())
      ? fecha.toISOString()
      : null;
  }

  return null;
}

/**
 * Convierte un valor de fecha a milisegundos desde epoch.
 * Se usa para ordenar y comparar fechas sin depender del tipo original.
 *
 * @param {*} valor
 * @returns {number|null} Milisegundos o null si no es una fecha válida.
 */
function aMillis(valor) {
  if (valor === null || valor === undefined || valor === '') return null;

  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;

  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : valor.getTime();
  }

  if (typeof valor.toDate === 'function') {
    const fecha = valor.toDate();
    return fecha instanceof Date && !Number.isNaN(fecha.getTime())
      ? fecha.getTime()
      : null;
  }

  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha.getTime();
}

module.exports = { aISO, aMillis };
