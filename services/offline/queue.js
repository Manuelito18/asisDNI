// services/offline/queue.js — Cola offline (REQ 5-offline-first)
// Operaciones pendientes en expo-sqlite; se re-ejecutan al recuperar red.
// La idempotencia la garantiza el servidor (guardar_registro_offline).
import * as SQLite from "expo-sqlite";
import { supabase } from "../supabase/supabase";
import logger from "../../src/utils/logger";
import { cifrarPayload, descifrarPayload, obtenerClave } from "./cifrado";

const MAX_REINTENTOS = 3;
const DB_NAME = "asisdni-offline.db";
const BACKOFF_MS = [0, 60_000, 120_000, 240_000]; // 0, 1, 2, 4 min

let dbPromise = null;

function obtenerDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS offline_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          operacion TEXT NOT NULL,
          payload TEXT NOT NULL,
          estado TEXT NOT NULL DEFAULT 'pendiente',
          reintentos INTEGER NOT NULL DEFAULT 0,
          next_retry_at TEXT,
          mensaje_error TEXT,
          creado_en TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
      // Migración: agregar columnas faltantes en DBs existentes
      await db
        .execAsync(
          `
        ALTER TABLE offline_queue ADD COLUMN next_retry_at TEXT;
      `,
        )
        .catch(() => {});
      await db
        .execAsync(
          `
        CREATE INDEX IF NOT EXISTS idx_offline_queue_estado_id
          ON offline_queue(estado, id);
      `,
        )
        .catch(() => {});
      return db;
    });
  }
  return dbPromise;
}

/** Encola una operación para sincronizar (payload = args del RPC), cifrada. */
export async function enqueueOperacion(operacion, payload) {
  const db = await obtenerDb();
  let almacenado;
  try {
    almacenado = await cifrarPayload(payload);
  } catch (e) {
    // Fallback seguro: nunca romper el registro offline por un fallo de cifrado.
    logger.warn(
      "No se pudo cifrar el payload; se guarda en claro:",
      e?.message,
    );
    almacenado = JSON.stringify(payload);
  }
  await db.runAsync(
    "INSERT INTO offline_queue (operacion, payload) VALUES (?, ?)",
    operacion,
    almacenado,
  );
}

/** Lee un payload: descifra si es ciphertext; conserva filas legacy en JSON plano. */
async function leerPayload(row) {
  try {
    return JSON.parse(row.payload);
  } catch {
    // no es JSON plano → ciphertext
  }
  try {
    const clave = await obtenerClave();
    return JSON.parse(descifrarPayload(row.payload, clave));
  } catch (e) {
    logger.error("No se pudo descifrar el payload de la cola:", e?.message);
    return null;
  }
}

export async function getPendientes() {
  const db = await obtenerDb();
  const rows = await db.getAllAsync(
    "SELECT * FROM offline_queue WHERE estado = 'pendiente' AND (next_retry_at IS NULL OR next_retry_at <= datetime('now')) ORDER BY id ASC",
  );
  return Promise.all(
    rows.map(async (r) => ({ ...r, payload: await leerPayload(r) })),
  );
}

export async function contarPendientes() {
  const db = await obtenerDb();
  const rows = await db.getAllAsync(
    "SELECT COUNT(*) as n FROM offline_queue WHERE estado = 'pendiente' AND (next_retry_at IS NULL OR next_retry_at <= datetime('now'))",
  );
  return rows[0]?.n || 0;
}

/** Operaciones que fallaron por error de negocio (para feedback en la UI). */
export async function getErrores() {
  const db = await obtenerDb();
  const rows = await db.getAllAsync(
    "SELECT * FROM offline_queue WHERE estado = 'error' ORDER BY id ASC",
  );
  return Promise.all(
    rows.map(async (r) => ({ ...r, payload: await leerPayload(r) })),
  );
}

async function eliminar(id) {
  const db = await obtenerDb();
  await db.runAsync("DELETE FROM offline_queue WHERE id = ?", id);
}

async function marcarError(id, mensaje) {
  const db = await obtenerDb();
  await db.runAsync(
    "UPDATE offline_queue SET estado = 'error', reintentos = ?, next_retry_at = NULL, mensaje_error = ? WHERE id = ?",
    MAX_REINTENTOS,
    mensaje || null,
    id,
  );
}

async function registrarReintento(id, reintentos, mensaje) {
  const db = await obtenerDb();
  const delayMs = BACKOFF_MS[Math.min(reintentos, BACKOFF_MS.length - 1)];
  const nextRetry = new Date(Date.now() + delayMs).toISOString();
  await db.runAsync(
    "UPDATE offline_queue SET reintentos = ?, next_retry_at = ?, mensaje_error = ? WHERE id = ?",
    reintentos,
    nextRetry,
    mensaje || null,
    id,
  );
}

/** ¿El fallo es transitorio (red/5xx) y merece reintento en la próxima conexión? */
function esReintentable(e) {
  if (!e) return false;
  const status = Number(e?.status);
  if (status >= 500) return true;
  const texto = `${e?.message || ""} ${e?.name || ""}`.toLowerCase();
  return (
    !e?.code &&
    !status &&
    /failed to fetch|network request failed|network error|timeout|econn|socket|unreachable/i.test(
      texto,
    )
  );
}

/**
 * Reintenta operaciones en estado 'error' que podrían ser reintentables
 * tras re-login (p. ej. 401 sesion expirada). Las marca como pendientes.
 */
export async function reencolarTrasReLogin() {
  const db = await obtenerDb();
  await db.runAsync(
    "UPDATE offline_queue SET estado = 'pendiente', reintentos = 0, next_retry_at = NULL, mensaje_error = NULL WHERE estado = 'error' AND mensaje_error LIKE '%sesión%' OR estado = 'error' AND mensaje_error LIKE '%401%' OR estado = 'error' AND mensaje_error LIKE '%unauthorized%'",
  );
}

/** Re-ejecuta las operaciones pendientes. Devuelve resumen. */
export async function sincronizarPendientes() {
  const pendientes = await getPendientes();
  let sincronizados = 0;
  let fallaron = 0;

  for (const op of pendientes) {
    try {
      // Payload ilegible (cifrado de formato anterior a AES-GCM o corrupto):
      // marcarlo como error lo saca del contador de pendientes y queda
      // visible en la UI para que el usuario vuelva a registrar la operación.
      if (op.payload == null) {
        await marcarError(
          op.id,
          "Payload ilegible o de formato antiguo: vuelve a registrar la operación.",
        );
        fallaron += 1;
        continue;
      }
      const { error } = await supabase.rpc(op.operacion, op.payload);
      if (error) throw error;

      // El servidor aceptó la operación; si ya existía (idempotencia), se elimina.
      await eliminar(op.id);
      sincronizados += 1;
    } catch (e) {
      if (esReintentable(e)) {
        const nuevosReintentos = (op.reintentos || 0) + 1;
        if (nuevosReintentos >= MAX_REINTENTOS) {
          logger.warn(
            `Sync offline máx. reintentos alcanzado (${op.operacion}#${op.id}):`,
            e?.message,
          );
          await marcarError(op.id, e?.message);
        } else {
          logger.warn(
            `Sync offline reintentará (${op.operacion}#${op.id}) en ${BACKOFF_MS[Math.min(nuevosReintentos, BACKOFF_MS.length - 1)] / 1000}s:`,
            e?.message,
          );
          await registrarReintento(op.id, nuevosReintentos, e?.message);
        }
      } else {
        // Error de negocio/validación (p. ej. "sesión ya enviada y bloqueada",
        // "alumno no matriculado"): reintentar nunca tendrá éxito.
        logger.warn(
          `Sync offline falló definitivo (${op.operacion}#${op.id}):`,
          e?.message,
        );
        await marcarError(op.id, e?.message);
      }
      fallaron += 1;
    }
  }

  return { sincronizados, fallaron, restantes: await contarPendientes() };
}
