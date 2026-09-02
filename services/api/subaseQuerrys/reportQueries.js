// services/api/subaseQuerrys/reportQueries.js
import { supabase } from "../../supabase/supabase";

// REQ 4: reportes. Todas las queries respetan RLS (cada rol ve solo lo suyo).

/** Clases de un periodo (incluye periodos cerrados: reportes históricos). */
export async function getClassesByPeriod(periodId) {
  const { data, error } = await supabase
    .from("classes")
    .select("id, name")
    .eq("period_id", periodId)
    .order("name", { ascending: true });

  if (error) throw error;
  return data || [];
}

/** Resumen de sesiones por periodo (vista con period_id). */
export async function getSessionSummaries(periodId) {
  const { data, error } = await supabase
    .from("v_session_summary")
    .select(
      "session_id, class_id, class_name, session_date, topic, matriculados, presentes, tardanzas, ausentes, ofrenda",
    )
    .eq("period_id", periodId)
    .order("session_date", { ascending: false });

  if (error) throw error;
  return data || [];
}

/** Evolución individual de un alumno: su historial de asistencia. */
export async function getMemberAttendance(studentId) {
  const { data, error } = await supabase
    .from("student_attendance")
    .select(
      `
      status,
      class_sessions (
        session_date,
        class_id,
        classes (period_id, name)
      )
    `,
    )
    .eq("student_id", studentId)
    .order("class_sessions(session_date)", { ascending: false });

  if (error) throw error;
  return (data || []).map((a) => ({
    status: a.status,
    session_date: a.class_sessions?.session_date || null,
    class_name: a.class_sessions?.classes?.name || "Sin clase",
  }));
}

/** Asistencia del staff por periodo (cumplimiento). */
export async function getStaffAttendance(periodId) {
  const { data: clases } = await supabase
    .from("classes")
    .select("id")
    .eq("period_id", periodId);

  const classIds = (clases || []).map((c) => c.id);
  if (classIds.length === 0) return [];

  const { data, error } = await supabase
    .from("staff_attendance")
    .select(
      `
      user_id,
      status,
      profiles!staff_attendance_user_id_fkey (full_name),
      class_sessions (session_date)
    `,
    )
    .in("class_sessions.class_id", classIds);

  if (error) throw error;

  const porMiembro = {};
  (data || []).forEach((a) => {
    const id = a.user_id;
    if (!porMiembro[id]) {
      porMiembro[id] = {
        nombre: a.profiles?.full_name || "Sin nombre",
        sesiones: 0,
        presente: 0,
        tardanza: 0,
        ausente: 0,
        justificado: 0,
      };
    }
    porMiembro[id].sesiones += 1;
    if (porMiembro[id][a.status] !== undefined) porMiembro[id][a.status] += 1;
  });

  return Object.values(porMiembro).sort((x, y) =>
    x.nombre.localeCompare(y.nombre),
  );
}

/** Rendimiento de ofrendas por clase: total validado + sesiones sin reporte. */
export async function getOfrendasPorClase(periodId) {
  const resumenes = await getSessionSummaries(periodId);

  const porClase = {};
  resumenes.forEach((s) => {
    if (!porClase[s.class_id]) {
      porClase[s.class_id] = {
        class_name: s.class_name,
        sesiones: 0,
        sinReporte: 0,
        totalValidado: 0,
      };
    }
    porClase[s.class_id].sesiones += 1;
    const monto = Number(s.ofrenda) || 0;
    if (monto > 0) {
      porClase[s.class_id].totalValidado += monto;
    } else {
      porClase[s.class_id].sinReporte += 1;
    }
  });

  return Object.values(porClase).sort((x, y) =>
    x.class_name.localeCompare(y.class_name),
  );
}
