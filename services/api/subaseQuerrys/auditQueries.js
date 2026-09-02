// services/api/subaseQuerrys/auditQueries.js
import { supabase } from "../../supabase/supabase";

// REQ 5-trazabilidad: auditoría inmutable de eventos críticos.
// Solo admin puede leer (policy audit_log_select); los datos llegan ya filtrados.

const TABLAS = {
  student_attendance: "Asistencia",
  staff_attendance: "Asistencia staff",
  enrollments: "Matrícula",
  transactions: "Movimiento",
};

export const TABLAS_AUDIT = Object.entries(TABLAS).map(([value, label]) => ({
  value,
  label,
}));

export function labelAuditTable(tableName) {
  return TABLAS[tableName] || tableName;
}

export const OPERACIONES_AUDIT = {
  INSERT: { label: "Registro", color: "#16a34a" },
  UPDATE: { label: "Corrección", color: "#d97706" },
  DELETE: { label: "Eliminado", color: "#dc2626" },
};

export const PAGE_SIZE_AUDIT = 40;

/**
 * Página de eventos de auditoría con paginación por cursor (keyset).
 * El cursor combina `created_at` + `id` (bigserial) para no saltar ni
 * repetir filas aunque haya timestamps idénticos (N3 / UX-01).
 * - `cursor = null` => primera página.
 * - Filtros opcionales por tabla y operación.
 * @returns {Promise<{eventos: Array, siguienteCursor: Object|null}>}
 */
export async function getAuditLog({
  limit = PAGE_SIZE_AUDIT,
  cursor = null,
  tableName = null,
  operation = null,
} = {}) {
  let query = supabase
    .from("audit_log")
    .select(
      `
      id,
      table_name,
      operation,
      record_id,
      old_data,
      new_data,
      created_at,
      profiles!audit_log_user_id_fkey (full_name)
    `,
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1); // +1 para saber si hay más

  if (tableName) query = query.eq("table_name", tableName);
  if (operation) query = query.eq("operation", operation);

  if (cursor) {
    // Filas estrictamente "después" de (created_at, id) en orden DESC:
    // created_at < ts  OR  (created_at = ts AND id < idCursor).
    const ts = new Date(cursor.created_at)
      .toISOString()
      .replace(/\.\d+Z$/, "Z"); // sin ms para evitar puntos en el filtro
    query = query.or(
      `and(created_at.lt.${ts}),and(created_at.eq.${ts},id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  const filas = data || [];
  const hayMas = filas.length > limit;
  const pagina = hayMas ? filas.slice(0, limit) : filas;
  const ultima = pagina[pagina.length - 1];

  return {
    eventos: pagina.map((e) => ({
      ...e,
      table_label: labelAuditTable(e.table_name),
      user_name: e.profiles?.full_name || "Sistema",
    })),
    siguienteCursor:
      hayMas && ultima
        ? { created_at: ultima.created_at, id: ultima.id }
        : null,
  };
}

/** Campos que cambiaron entre old_data y new_data (solo UPDATE). */
export function camposCambiados(entry) {
  if (!entry.old_data || !entry.new_data) return null;
  const cambios = [];
  for (const key of new Set([
    ...Object.keys(entry.old_data),
    ...Object.keys(entry.new_data),
  ])) {
    const antes = JSON.stringify(entry.old_data[key]);
    const despues = JSON.stringify(entry.new_data[key]);
    if (antes !== despues) {
      cambios.push({
        campo: key,
        antes: entry.old_data[key],
        despues: entry.new_data[key],
      });
    }
  }
  return cambios;
}
