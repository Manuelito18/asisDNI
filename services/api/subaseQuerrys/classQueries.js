// services/api/supabase/classesQueries.js
import { supabase } from "../../supabase/supabase"; // ajusta la ruta según tu estructura
import logger from "../../../src/utils/logger";
import { invalidateCache } from "../../../src/data/queryCache";

// El nombre del maestro (titular) ahora vive en class_staff (no en classes.main_teacher_id)
const CLASS_SELECT = `
  id,
  name,
  description,
  period_id,
  is_active,
  min_age,
  max_age,
  class_staff (
    user_id,
    role_in_class,
    puede_registrar,
    puede_gestionar_matriculas,
    puede_gestionar_dinero,
    profiles (id, full_name, photo_url, is_active)
  ),
  enrollments (id, status)
`;

function formatClase(clase, sessions = []) {
  const staff = clase.class_staff || [];
  const titular = staff.find((s) => s.role_in_class === "titular");
  const activos = (clase.enrollments || []).filter(
    (e) => e.status === "activo",
  );

  return {
    id: clase.id,
    name: clase.name,
    description: clase.description || "",
    period_id: clase.period_id,
    min_age: clase.min_age ?? null,
    max_age: clase.max_age ?? null,
    main_teacher_id: titular?.user_id || null,
    main_teacher_name: titular?.profiles?.full_name || "Sin maestra asignada",
    main_teacher_active: titular
      ? titular.profiles?.is_active !== false
      : false,
    staff,
    alumnosCount: activos.length,
    asistenciaHoy: sessions.length > 0,
  };
}

export async function getActivePeriod() {
  const { data, error } = await supabase
    .from("academic_periods")
    .select("id, name, start_date, end_date")
    .eq("is_active", true)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

export async function getClasses() {
  try {
    const period = await getActivePeriod();
    if (!period) return [];

    const { data, error } = await supabase
      .from("classes")
      .select(CLASS_SELECT)
      .eq("period_id", period.id)
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (error) {
      logger.error(
        "Error al obtener clases:",
        error.message,
        error.details,
        error.hint,
      );
      return [];
    }

    return (data || []).map((clase) => formatClase(clase));
  } catch (error) {
    logger.error("Excepción al obtener clases:", error);
    return [];
  }
}

/**
 * Clases activas del periodo lectivo activo, en formato ligero para
 * pickers (p.ej. seleccionar clase al matricular un alumno).
 */
export async function getClasesPeriodoActivo() {
  try {
    const periodo = await getActivePeriod();
    if (!periodo) return [];

    const { data, error } = await supabase
      .from("classes")
      .select("id, name, min_age, max_age")
      .eq("period_id", periodo.id)
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    logger.error("Excepción al obtener clases del periodo activo:", error);
    return [];
  }
}

export async function getClassesHoy() {
  try {
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const period = await getActivePeriod();
    if (!period) return [];

    const [classesRes, sessionsRes] = await Promise.all([
      supabase
        .from("classes")
        .select(CLASS_SELECT)
        .eq("period_id", period.id)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("class_sessions")
        .select("class_id")
        .eq("session_date", today),
    ]);

    if (classesRes.error) throw classesRes.error;

    const conSesionHoy = new Set(
      (sessionsRes.data || []).map((s) => s.class_id),
    );

    return (classesRes.data || []).map((clase) =>
      formatClase(clase, conSesionHoy.has(clase.id) ? [clase.id] : []),
    );
  } catch (error) {
    logger.error("Excepción al obtener clases:", error);
    return [];
  }
}

export async function getClassStaff(classId) {
  try {
    const { data, error } = await supabase
      .from("class_staff")
      .select(
        "user_id, role_in_class, puede_registrar, puede_gestionar_matriculas, puede_gestionar_dinero, profiles (id, full_name)",
      )
      .eq("class_id", classId);

    if (error) throw error;
    return data || [];
  } catch (error) {
    logger.error("Excepción al obtener staff de clase:", error);
    return [];
  }
}

/**
 * REQ 1.2: permisos del usuario actual en una clase (para ajustar la UI:
 * ocultar la ofrenda si no tiene permiso 'dinero', etc.). El titular siempre
 * los tiene todos. Devuelve null si el usuario no es staff de la clase.
 */
export async function getMisPermisosClase(classId) {
  try {
    const { data, error } = await supabase
      .from("class_staff")
      .select(
        "role_in_class, puede_registrar, puede_gestionar_matriculas, puede_gestionar_dinero",
      )
      .eq("class_id", classId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;
    if (data.role_in_class === "titular") {
      return {
        puede_registrar: true,
        puede_gestionar_matriculas: true,
        puede_gestionar_dinero: true,
      };
    }
    return data;
  } catch (error) {
    logger.error("Excepción al obtener permisos de la clase:", error);
    return null;
  }
}

/**
 * Versión batch: obtiene permisos del usuario actual para múltiples clases
 * en una sola query (evita N+1 en PerfilScreen).
 * Devuelve Map<classId, permisos|null>.
 */
export async function getMisPermisosClaseBatch(classIds) {
  if (!classIds?.length) return new Map();
  try {
    const { data, error } = await supabase
      .from("class_staff")
      .select(
        "class_id, role_in_class, puede_registrar, puede_gestionar_matriculas, puede_gestionar_dinero",
      )
      .in("class_id", classIds);

    if (error) throw error;

    const mapa = new Map();
    for (const row of data || []) {
      if (row.role_in_class === "titular") {
        mapa.set(row.class_id, {
          puede_registrar: true,
          puede_gestionar_matriculas: true,
          puede_gestionar_dinero: true,
        });
      } else {
        mapa.set(row.class_id, {
          puede_registrar: row.puede_registrar,
          puede_gestionar_matriculas: row.puede_gestionar_matriculas,
          puede_gestionar_dinero: row.puede_gestionar_dinero,
        });
      }
    }
    return mapa;
  } catch (error) {
    logger.error("Excepción al obtener permisos batch:", error);
    return new Map();
  }
}

export async function getClassById(classId) {
  try {
    const { data, error } = await supabase
      .from("classes")
      .select(CLASS_SELECT)
      .eq("id", classId)
      .maybeSingle();

    if (error) throw error;
    return data ? formatClase(data) : null;
  } catch (error) {
    logger.error("Excepción al obtener clase por id:", error);
    return null;
  }
}

export async function getClassSessions(classId) {
  try {
    const [resumenRes, sessionsRes, txRes] = await Promise.all([
      supabase
        .from("v_session_summary")
        .select(
          "session_id, session_date, topic, presentes, ausentes, tardanzas, matriculados, ofrenda",
        )
        .eq("class_id", classId)
        .order("session_date", { ascending: false }),
      supabase
        .from("class_sessions")
        .select("id, is_locked")
        .eq("class_id", classId),
      (async () => {
        // Estado de la ofrenda por sesión (REQ 3.3: pendiente/validada/rechazada)
        const { data, error } = await supabase
          .from("class_sessions")
          .select("id")
          .eq("class_id", classId);
        if (error || !data?.length) return { data: [] };
        return supabase
          .from("transactions")
          .select("class_session_id, offering_status")
          .eq("type", "ingreso")
          .in(
            "class_session_id",
            data.map((s) => s.id),
          );
      })(),
    ]);

    if (resumenRes.error) throw resumenRes.error;

    const locked = new Map(
      (sessionsRes.data || []).map((s) => [s.id, s.is_locked]),
    );
    const estadosOfrenda = new Map(
      (txRes.data || []).map((t) => [t.class_session_id, t.offering_status]),
    );

    return (resumenRes.data || []).map((s) => ({
      ...s,
      is_locked: Boolean(locked.get(s.session_id)),
      offering_status: estadosOfrenda.get(s.session_id) || null,
    }));
  } catch (error) {
    logger.error("Excepción al obtener sesiones de clase:", error);
    return [];
  }
}

export async function enviarSesion(
  sessionId,
  topic = null,
  observations = null,
) {
  const { data, error } = await supabase.rpc("enviar_sesion", {
    p_session_id: sessionId,
    p_topic: topic,
    p_observations: observations,
  });

  if (error) throw error;
  invalidateCache("classes");
  invalidateCache("reportes");
  invalidateCache("home");
  invalidateCache("finance");
  return data;
}

/**
 * REQ 5-offline: guarda el registro de asistencia completo en UNA llamada
 * atómica e idempotente (sesión + asistencias + titular + ofrenda + envío).
 * payload: { class_id, date, topic, observations, asistencias,
 *            asistencia_maestra, ofrenda }
 */
export async function guardarRegistroOffline(payload) {
  const { data, error } = await supabase.rpc("guardar_registro_offline", {
    p_payload: payload,
  });
  if (error) throw error;
  invalidateCache("classes");
  invalidateCache("reportes");
  invalidateCache("home");
  invalidateCache("finance");
  return data;
}

export async function reabrirSesion(sessionId) {
  const { data, error } = await supabase.rpc("reabrir_sesion", {
    p_session_id: sessionId,
  });

  if (error) throw error;
  invalidateCache("classes");
  invalidateCache("reportes");
  invalidateCache("home");
  invalidateCache("finance");
  return data;
}

/**
 * REQ 2.3: cambia el estado de una matrícula (activo/retirado/graduado).
 * El RPC valida el permiso 'matriculas' en la clase y audita el cambio.
 */
export async function cambiarEstadoMatricula(enrollmentId, status) {
  const { data, error } = await supabase.rpc("cambiar_estado_matricula", {
    p_enrollment_id: enrollmentId,
    p_status: status,
  });

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("classes");
  invalidateCache("reportes");
  return data;
}

/**
 * Añade un ayudante a la clase con sus permisos por asignación
 * (RLS class_staff_write: solo admin/pastor).
 */
export async function addAyudanteAClase(classId, userId) {
  const { data, error } = await supabase
    .from("class_staff")
    .insert({ class_id: classId, user_id: userId, role_in_class: "asistente" })
    .select()
    .single();

  if (error) throw error;
  invalidateCache("classes");
  return data;
}

/** Quita un ayudante de la clase (el titular no debe pasarse aquí). */
export async function removeAyudanteDeClase(classId, userId) {
  const { error } = await supabase
    .from("class_staff")
    .delete()
    .eq("class_id", classId)
    .eq("user_id", userId);

  if (error) throw error;
  invalidateCache("classes");
}

/**
 * Asigna (o reasigna) el maestro titular de una clase. Solo admin/pastor
 * (RLS class_staff_write). Quita primero cualquier titular previo —necesario
 * por el índice único one_main_teacher_per_class cuando el anterior quedó
 * inhabilitado— y luego inserta el nuevo con role_in_class 'titular'.
 */
export async function asignarTitularAClase(classId, userId) {
  const { error: errorPrevio } = await supabase
    .from("class_staff")
    .delete()
    .eq("class_id", classId)
    .eq("role_in_class", "titular");

  if (errorPrevio) throw errorPrevio;

  const { data, error } = await supabase
    .from("class_staff")
    .insert({ class_id: classId, user_id: userId, role_in_class: "titular" })
    .select()
    .single();

  if (error) throw error;
  invalidateCache("classes");
  return data;
}

/**
 * REQ 1.2: actualiza los permisos de un ayudante en la clase.
 * campos: { puede_registrar?, puede_gestionar_matriculas?, puede_gestionar_dinero? }
 */
export async function actualizarPermisosStaff(classId, userId, campos) {
  const { data, error } = await supabase
    .from("class_staff")
    .update(campos)
    .eq("class_id", classId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw error;
  invalidateCache("classes");
  return data;
}

/**
 * Actualiza los datos editables de una clase (RLS: admin/pastor).
 * campos: { name?, description?, min_age?, max_age? }
 */
export async function updateClass(classId, campos) {
  const { data, error } = await supabase
    .from("classes")
    .update(campos)
    .eq("id", classId)
    .select("id, name, description, min_age, max_age")
    .single();

  if (error) throw error;
  invalidateCache("classes");
  return data;
}

/**
 * Reasigna un alumno a otra clase actualizando su matrícula activa.
 * El trigger validate_enrollment_age rechaza el cambio si la edad queda
 * fuera del rango de la clase destino, salvo que se marque excepcionEdad.
 * Se envía excepcion_edad siempre para que la validación refleje lo
 * confirmado en la UI (no herede una excepción anterior).
 * motivoExcepcion (opcional) solo se guarda cuando hay excepción; si no la
 * hay, se limpia cualquier motivo heredado.
 */
export async function reassignStudent(
  enrollmentId,
  newClassId,
  excepcionEdad = false,
  motivoExcepcion = null,
) {
  const { data, error } = await supabase
    .from("enrollments")
    .update({
      class_id: newClassId,
      excepcion_edad: Boolean(excepcionEdad),
      motivo_excepcion: excepcionEdad ? motivoExcepcion || null : null,
    })
    .eq("id", enrollmentId)
    .select()
    .single();

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("classes");
  invalidateCache("reportes");
  return data;
}

/**
 * Detalle completo de una sesión (clase + fecha) para vista de solo lectura.
 * Devuelve null si no existe sesión. Las lecturas accesorias (titular,
 * ofrenda) fallan en silencio si RLS las restringe; las asistencias son
 * imprescindibles y sí propagan error.
 */
export async function createClass(classData) {
  const { data, error } = await supabase
    .from("classes")
    .insert([classData])
    .select()
    .single();

  if (error) throw error;
  invalidateCache("classes");
  return data;
}

export async function createClassStaff(staffRows) {
  const { error } = await supabase.from("class_staff").insert(staffRows);

  if (error) throw error;
  invalidateCache("classes");
}

export async function getSessionLockState(classId, date) {
  if (!classId || !date) return false;
  const { data, error } = await supabase
    .from("class_sessions")
    .select("is_locked")
    .eq("class_id", classId)
    .eq("session_date", date)
    .maybeSingle();
  if (error) {
    logger.error("getSessionLockState error:", error);
    return false;
  }
  return Boolean(data?.is_locked);
}

export async function getSessionDetail(classId, date) {
  const sesionRes = await supabase
    .from("class_sessions")
    .select("id, session_date, topic, observations, is_locked, sent_at")
    .eq("class_id", classId)
    .eq("session_date", date)
    .maybeSingle();

  if (sesionRes.error) throw sesionRes.error;
  const sesion = sesionRes.data;
  if (!sesion) return null;

  const [alumnosRes, staffRes, titularRes, txRes] = await Promise.all([
    supabase
      .from("student_attendance")
      .select(
        "student_id, status, student:student_id (id, full_name, birth_date, photo_url)",
      )
      .eq("session_id", sesion.id),
    supabase
      .from("staff_attendance")
      .select("user_id, status")
      .eq("session_id", sesion.id),
    supabase
      .from("class_staff")
      .select("user_id, profiles (full_name)")
      .eq("class_id", classId)
      .eq("role_in_class", "titular")
      .maybeSingle(),
    supabase
      .from("transactions")
      .select("amount, offering_status, method")
      .eq("class_session_id", sesion.id)
      .eq("type", "ingreso")
      .maybeSingle(),
  ]);

  if (alumnosRes.error) throw alumnosRes.error;

  const titularAsis = (staffRes.data || []).find(
    (s) => s.user_id === titularRes.data?.user_id,
  );

  return {
    sessionId: sesion.id,
    sessionDate: sesion.session_date,
    topic: sesion.topic || "",
    observations: sesion.observations || "",
    isLocked: Boolean(sesion.is_locked),
    sentAt: sesion.sent_at,
    asistencias: (alumnosRes.data || []).map((a) => ({
      student_id: a.student_id,
      status: a.status,
      // Puede venir null si RLS de students oculta la ficha (p.ej. tesorero,
      // que por privacidad solo ve agregados); la UI usa un nombre genérico.
      student: a.student,
    })),
    asistenciaMaestra: titularAsis ? titularAsis.status !== "ausente" : null,
    maestraNombre: titularRes.data?.profiles?.full_name || null,
    ofrenda: txRes.error || !txRes.data ? 0 : Number(txRes.data.amount),
    offeringStatus: txRes.error ? null : (txRes.data?.offering_status ?? null),
    metodoPago: txRes.error ? null : (txRes.data?.method ?? null),
  };
}
