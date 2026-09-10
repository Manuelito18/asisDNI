// services/api/supabase/membersQueries.js   (o donde prefieras guardarla)
import { supabase } from "../../supabase/supabase"; // ajusta la ruta
import logger from "../../../src/utils/logger";
import { invalidateCache } from "../../../src/data/queryCache";

/**
 * Obtiene todos los miembros (estudiantes) activos de la base de datos
 * Incluye el estado de matrícula de su última inscripción
 * @returns {Promise<Array>} Lista de miembros o array vacío si hay error
 */
export async function getMembers() {
  try {
    const { data, error } = await supabase
      .from("students")
      .select(
        `id, full_name, birth_date, gender, document_number, phone, email, photo_url, is_active,
         enrollments (id, status, classes (id, name))`,
      )
      .eq("is_active", true)
      .order("full_name", { ascending: true });

    if (error) {
      logger.error("Error al obtener los miembros:", error);
      return [];
    }

    // Mapear para incluir el estado de matrícula de la primera clase
    return (data || []).map((m) => ({
      ...m,
      enrollment_status: m.enrollments?.[0]?.status || null,
      class_name: m.enrollments?.[0]?.classes?.name || "Sin clase",
    }));
  } catch (error) {
    logger.error("Excepción al obtener los miembros:", error);
    return [];
  }
}
// Si solo quieres el CONTEO (como el ejemplo original)
export async function getMembersCount() {
  try {
    const { count, error } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true });

    if (error) {
      logger.error("Error al obtener conteo:", error);
      return 0;
    }
    return count ?? 0;
  } catch (error) {
    logger.error("Excepción al obtener conteo:", error);
    return 0;
  }
}

// Si quieres buscar por nombre (para el buscador)
export async function searchMembers(searchTerm) {
  try {
    const { data, error } = await supabase
      .from("students")
      .select(
        `id, full_name, birth_date, gender, document_number, phone, email, photo_url, is_active,
         enrollments (id, status, classes (id, name))`,
      )
      .eq("is_active", true)
      .ilike("full_name", `%${searchTerm}%`)
      .order("full_name", { ascending: true });

    if (error) throw error;
    return (data || []).map((m) => ({
      ...m,
      enrollment_status: m.enrollments?.[0]?.status || null,
      class_name: m.enrollments?.[0]?.classes?.name || "Sin clase",
    }));
  } catch (error) {
    logger.error("Error buscando miembros:", error);
    return [];
  }
}

export async function getMemberFull(id) {
  try {
    const { data, error } = await supabase
      .from("students")
      .select(
        `
        id, full_name, birth_date, gender, document_number, phone, email,
        photo_url, is_active, allergies, notes,
        enrollments (
          id,
          status,
          excepcion_edad,
          motivo_excepcion,
          classes (
            id,
            name,
            min_age,
            max_age
          )
        ),
        student_attendance (count)
      `,
      )
      .eq("id", id)
      .single();

    if (error) throw error;

    const formattedMember = {
      ...data,
      class_name: data.enrollments?.[0]?.classes?.name || "Sin clase asignada",
      // Conteo embebido: decide en la UI si el alumno es eliminable
      // (el RPC eliminar_alumno lo re-valida en el servidor).
      asistenciaCount: Number(data.student_attendance?.[0]?.count ?? 0),
    };

    return formattedMember;
  } catch (error) {
    logger.error("Error al obtener detalle del miembro:", error);
    return null;
  }
}

export async function getMembersClass(classId) {
  const { data, error } = await supabase
    .from("enrollments")
    .select(
      `
      student_id,
      students:student_id (
        *
      )
    `,
    )
    .eq("class_id", classId)
    .eq("status", "activo");

  if (error) {
    logger.error("Error en getMembersClass:", error);
    throw error;
  }

  const estudiantes = (data || [])
    .map((item) => item.students)
    .filter((estudiante) => estudiante !== null);

  return estudiantes;
}

/**
 * Alumnos activos de una clase con su enrollment_id, necesario para las
 * acciones administrativas (reasignar/retirar/graduar la matrícula).
 */
export async function getMatriculadosClase(classId) {
  const { data, error } = await supabase
    .from("enrollments")
    .select(
      `
      id,
      enrolled_at,
      excepcion_edad,
      motivo_excepcion,
      student:student_id (
        id,
        full_name,
        birth_date,
        gender,
        photo_url,
        allergies,
        notes
      )
    `,
    )
    .eq("class_id", classId)
    .eq("status", "activo")
    .order("enrolled_at", { ascending: true });

  if (error) {
    logger.error("Error en getMatriculadosClase:", error);
    throw error;
  }

  return (data || [])
    .filter((r) => r.student)
    .map((r) => ({
      enrollmentId: r.id,
      excepcionEdad: r.excepcion_edad,
      motivoExcepcion: r.motivo_excepcion || null,
      ...r.student,
    }));
}

// REQ 2.4: apoderados vinculados a un alumno (con parentesco y principal)

/**
 * Pre-validación N4: ¿ya existe un alumno igual?
 * Comprueba DNI exacto (unique en `document_number`, citext) y/o
 * el par nombre+fecha (unique `students_unique_person` en minúsculas).
 * Devuelve coincidencias; `excludeId` excluye al propio registro en edición.
 */
export async function buscarAlumnoDuplicado({
  document_number,
  full_name,
  birth_date,
  excludeId = null,
}) {
  const condiciones = [];

  if (document_number && document_number.trim()) {
    condiciones.push(
      supabase
        .from("students")
        .select("id, full_name, document_number, birth_date")
        .eq("document_number", document_number.trim()),
    );
  }
  if (full_name && full_name.trim() && birth_date) {
    condiciones.push(
      supabase
        .from("students")
        .select("id, full_name, document_number, birth_date")
        .ilike("full_name", full_name.trim())
        .eq("birth_date", birth_date),
    );
  }

  if (condiciones.length === 0) return [];

  const resultados = await Promise.all(condiciones);
  const vistos = new Set();
  const duplicados = [];
  for (const { data, error } of resultados) {
    if (error) throw error;
    for (const s of data || []) {
      if (excludeId && s.id === excludeId) continue;
      if (vistos.has(s.id)) continue;
      vistos.add(s.id);
      duplicados.push(s);
    }
  }
  return duplicados;
}

/**
 * Pre-validación N4: apoderado posiblemente duplicado por teléfono y/o
 * email (señal fuerte) o por mismo nombre si no hay más datos.
 */
export async function buscarApoderadoDuplicado({
  full_name,
  phone,
  email,
  excludeId = null,
}) {
  const condiciones = [];

  if (phone && phone.trim()) {
    condiciones.push(
      supabase
        .from("guardians")
        .select("id, full_name, phone, email")
        .eq("phone", phone.trim()),
    );
  }
  if (email && email.trim()) {
    condiciones.push(
      supabase
        .from("guardians")
        .select("id, full_name, phone, email")
        .eq("email", email.trim().toLowerCase()),
    );
  }
  // Nombre igual solo cuando no hay teléfono/email que afinen la señal.
  if (full_name && full_name.trim() && !phone?.trim() && !email?.trim()) {
    condiciones.push(
      supabase
        .from("guardians")
        .select("id, full_name, phone, email")
        .ilike("full_name", full_name.trim()),
    );
  }

  if (condiciones.length === 0) return [];

  const resultados = await Promise.all(condiciones);
  const vistos = new Set();
  const duplicados = [];
  for (const { data, error } of resultados) {
    if (error) throw error;
    for (const g of data || []) {
      if (excludeId && g.id === excludeId) continue;
      if (vistos.has(g.id)) continue;
      vistos.add(g.id);
      duplicados.push(g);
    }
  }
  return duplicados;
}

export async function getApoderadosDeAlumno(studentId) {
  try {
    const { data, error } = await supabase
      .from("student_guardians")
      .select(
        `
        guardian_id,
        relationship,
        is_primary,
        guardians (
          id,
          full_name,
          phone,
          email,
          address
        )
      `,
      )
      .eq("student_id", studentId)
      .order("is_primary", { ascending: false });

    if (error) throw error;

    return (data || [])
      .filter((row) => row.guardians)
      .map((row) => ({
        ...row.guardians,
        relationship: row.relationship,
        is_primary: row.is_primary,
      }));
  } catch (error) {
    logger.error("Error al obtener apoderados del alumno:", error);
    return [];
  }
}

// REQ 2.4: apoderados visibles para el usuario (para vincular nuevos)
export async function getApoderadosDisponibles() {
  try {
    const { data, error } = await supabase
      .from("guardians")
      .select("id, full_name, phone")
      .eq("is_active", true)
      .order("full_name", { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    logger.error("Error al obtener apoderados disponibles:", error);
    return [];
  }
}

export async function createStudent(studentData) {
  const { data, error } = await supabase
    .from("students")
    .insert([studentData])
    .select()
    .single();

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("home");
  return data;
}

export async function updateStudent(studentId, studentData) {
  const { error } = await supabase
    .from("students")
    .update(studentData)
    .eq("id", studentId);

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("home");
}

export async function updateStudentPhoto(studentId, photoUrl) {
  const { error } = await supabase
    .from("students")
    .update({ photo_url: photoUrl })
    .eq("id", studentId);

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("home");
}

/**
 * Elimina físicamente un alumno (RPC eliminar_alumno, solo admin).
 * El servidor rechaza si el alumno tiene asistencias; las matrículas y los
 * vínculos de apoderados caen en cascada (los apoderados se conservan).
 * IMPORTANTE: borra también la foto — llámalo DESPUÉS de removeStudentPhotos
 * (la RLS del bucket deja de ver los objetos cuando el alumno ya no existe).
 */
export async function deleteStudent(studentId) {
  const { error } = await supabase.rpc("eliminar_alumno", {
    p_student_id: studentId,
  });

  if (error) {
    logger.error("Error eliminando alumno:", error);
    throw error;
  }
  invalidateCache("members");
  invalidateCache("home");
  invalidateCache("classes");
  invalidateCache("reportes");
}

export async function createEnrollment(enrollmentData) {
  const { error } = await supabase.from("enrollments").insert([enrollmentData]);

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("classes");
  invalidateCache("reportes");
}

export async function upsertEnrollment(enrollmentData, onConflict) {
  const { error } = await supabase
    .from("enrollments")
    .upsert(enrollmentData, { onConflict });

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("classes");
  invalidateCache("reportes");
}

export async function createGuardian(guardianData) {
  const { data, error } = await supabase
    .from("guardians")
    .insert([guardianData])
    .select()
    .single();

  if (error) throw error;
  invalidateCache("members");
  invalidateCache("home");
  return data;
}

export async function createStudentGuardian(linkData) {
  const { error } = await supabase.from("student_guardians").insert([linkData]);

  if (error) throw error;
  invalidateCache("members");
}

export async function getUsers() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .order("full_name", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function linkGuardian({
  studentId,
  guardianId,
  relationship,
  isPrimary,
}) {
  const { error } = await supabase.from("student_guardians").insert([
    {
      student_id: studentId,
      guardian_id: guardianId,
      relationship,
      is_primary: isPrimary,
    },
  ]);
  if (error) throw error;
  invalidateCache("members");
}

export async function updateGuardianRelationship({
  studentId,
  guardianId,
  relationship,
}) {
  const { error } = await supabase
    .from("student_guardians")
    .update({ relationship })
    .eq("student_id", studentId)
    .eq("guardian_id", guardianId);
  if (error) throw error;
  invalidateCache("members");
}

export async function setPrimaryGuardian({ studentId, guardianId }) {
  await supabase
    .from("student_guardians")
    .update({ is_primary: false })
    .eq("student_id", studentId);
  const { error } = await supabase
    .from("student_guardians")
    .update({ is_primary: true })
    .eq("student_id", studentId)
    .eq("guardian_id", guardianId);
  if (error) throw error;
  invalidateCache("members");
}

export async function unlinkGuardian({ studentId, guardianId }) {
  const { error } = await supabase
    .from("student_guardians")
    .delete()
    .eq("student_id", studentId)
    .eq("guardian_id", guardianId);
  if (error) throw error;
  invalidateCache("members");
}
