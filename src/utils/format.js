// src/utils/format.js — Utilidades de formato centralizadas

/**
 * Formatea un monto a soles peruanos
 * @param {number|string} monto
 * @returns {string}
 */
export function formatearMonto(monto) {
  return `S/ ${Number(monto || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

/**
 * Formatea un monto con decimales
 * @param {number|string} monto
 * @param {number} decimales - Cantidad de decimales (default 2)
 * @returns {string}
 */
export function formatearMontoDecimal(monto, decimales = 2) {
  return `S/ ${Number(monto || 0).toLocaleString("es-PE", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })}`;
}

/**
 * Capitaliza la primera letra de un string
 * @param {string} texto
 * @returns {string}
 */
export function capitalizar(texto) {
  if (!texto) return "";
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Trunca un texto a cierta longitud
 * @param {string} texto
 * @param {number} max - Longitud máxima
 * @returns {string}
 */
export function truncar(texto, max = 50) {
  if (!texto || texto.length <= max) return texto || "";
  return texto.slice(0, max - 3) + "...";
}
