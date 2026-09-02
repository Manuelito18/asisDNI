// src/utils/fechas.js — Utilidades de fechas centralizadas

/**
 * Calcula la edad en años a partir de una fecha ISO (YYYY-MM-DD)
 * @param {string} fechaISO - Fecha de nacimiento en formato ISO
 * @returns {number|null} Edad en años o null si fecha inválida
 */
export function calcularEdad(fechaISO) {
  if (!fechaISO) return null;
  const nacimiento = new Date(`${fechaISO}T00:00:00`);
  if (Number.isNaN(nacimiento.getTime())) return null;
  const hoy = new Date();
  let anios = hoy.getFullYear() - nacimiento.getFullYear();
  const m = hoy.getMonth() - nacimiento.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) anios--;
  return anios;
}

/**
 * Verifica si una edad está fuera del rango de una clase
 * @param {number|null} edad
 * @param {Object} clase - Objeto con min_age y max_age opcionales
 * @returns {boolean}
 */
export function estaFueraDeRango(edad, clase) {
  return Boolean(
    edad !== null &&
    ((clase?.min_age != null && edad < clase.min_age) ||
      (clase?.max_age != null && edad > clase.max_age)),
  );
}

/**
 * Formatea una fecha ISO a formato legible en español (PE)
 * @param {string} fechaISO - Fecha en formato YYYY-MM-DD
 * @returns {string}
 */
export function formatearFecha(fechaISO) {
  if (!fechaISO) return "";
  const date = new Date(`${fechaISO}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fechaISO;
  return date.toLocaleDateString("es-PE", {
    day: "numeric",
    month: "short",
  });
}

/**
 * Formatea una fecha ISO a formato largo en español (PE)
 * @param {string} fechaISO
 * @returns {string}
 */
export function formatearFechaLarga(fechaISO) {
  if (!fechaISO) return "";
  const date = new Date(`${fechaISO}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fechaISO;
  const texto = date.toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
