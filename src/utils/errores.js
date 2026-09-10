// src/utils/errores.js — utilidades de errores para la UI (ES, REQ 3.2)
const RED =
  /network|failed to fetch|fetch failed|timeout|econn|socket|offline|no internet/i;

/** ¿El error es de red (transitorio) y no de negocio? */
export const esErrorRed = (err) => RED.test((err?.message || "").toLowerCase());

/** Traduce errores RLS/RPC a mensajes amigables en español. */
export function mensajeAmigable(err, fallback = "Ocurrió un error inesperado") {
  const msg = (err?.message || "").trim();
  if (!msg) return fallback;
  if (esErrorRed(err)) {
    return "Sin conexión. Verifica tu internet e inténtalo de nuevo.";
  }

  const lower = msg.toLowerCase();
  const mapa = {
    "la sesión ya fue enviada y está bloqueada":
      "Esta sesión ya fue enviada y está bloqueada. Solo el administrador puede reabrirla.",
    "el alumno no está matriculado en la clase":
      "Un alumno de la lista ya no está matriculado en esta clase. Actualiza la lista de alumnos.",
    "no autorizado para registrar esta clase":
      "No tienes permiso para registrar asistencia en esta clase.",
    "la clase no existe": "La clase ya no existe o fue desactivada.",
    "no puedes desactivar tu propia cuenta":
      "No puedes desactivar tu propia cuenta.",
    "está fuera del rango":
      "La edad del alumno está fuera del rango del aula. Confirma la excepción para continuar.",
    "row-level security": "No tienes permiso para realizar esta acción.",
  };

  for (const [clave, valor] of Object.entries(mapa)) {
    if (lower.includes(clave)) return valor;
  }
  return msg || fallback;
}
