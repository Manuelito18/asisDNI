// services/api/subaseQuerrys/periodQueries.js
import { supabase } from "../../supabase/supabase";
import { invalidateCache } from "../../../src/data/queryCache";

/**
 * Crea un periodo lectivo y lo deja activo. El RPC (security definer)
 * cierra automáticamente el periodo activo anterior y solo acepta llamadas
 * de un admin activo (REQ 2.1: un solo periodo activo a la vez).
 */
export async function createPeriod({ name, start_date, end_date }) {
  const { data, error } = await supabase.rpc("admin_create_period", {
    p_name: name,
    p_start_date: start_date,
    p_end_date: end_date,
  });

  if (error) throw error;
  invalidateCache("periods");
  invalidateCache("classes");
  invalidateCache("reportes");
  return data || null;
}

/** Lista de periodos (para gestión/admin). */
export async function getPeriods() {
  const { data, error } = await supabase
    .from("academic_periods")
    .select("id, name, start_date, end_date, is_active")
    .order("start_date", { ascending: false });

  if (error) throw error;
  return data || [];
}
