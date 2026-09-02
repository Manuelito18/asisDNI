import { supabase } from "../../supabase/supabase";
import logger from "../../../src/utils/logger";

export async function getMonthlyFinance() {
  try {
    const { data, error } = await supabase
      .from("v_finance_monthly")
      .select("*")
      .limit(1);

    if (error) throw error;
    return data?.[0] || null;
  } catch (error) {
    logger.error("Error al obtener finanzas del mes:", error);
    return null;
  }
}

// REQ 4 resumen financiero: consolidado de TODOS los meses
export async function getMonthlyFinanceAll() {
  try {
    const { data, error } = await supabase
      .from("v_finance_monthly")
      .select("*")
      .order("mes", { ascending: false });

    if (error) throw error;
    return data || [];
  } catch (error) {
    logger.error("Error al obtener resumen mensual:", error);
    return [];
  }
}

export async function getAttendanceSummary() {
  try {
    const { data, error } = await supabase
      .from("v_session_summary")
      .select("matriculados, presentes")
      .limit(100);

    if (error) throw error;

    const totalMatriculados = (data || []).reduce(
      (acc, s) => acc + Number(s.matriculados || 0),
      0,
    );
    const totalPresentes = (data || []).reduce(
      (acc, s) => acc + Number(s.presentes || 0),
      0,
    );

    return {
      promedio:
        totalMatriculados > 0
          ? Math.round((totalPresentes / totalMatriculados) * 100)
          : 0,
      sesiones: (data || []).length,
    };
  } catch (error) {
    logger.error("Error al obtener resumen de asistencia:", error);
    return null;
  }
}
