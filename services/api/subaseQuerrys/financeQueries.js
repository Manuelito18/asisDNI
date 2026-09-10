// services/api/subaseQuerrys/financeQueries.js
import { supabase } from "../../supabase/supabase";
import { invalidateCache } from "../../../src/data/queryCache";

// REQ 3.4: el balance solo computa ofrendas 'validada' (y transacciones
// generales). Las pendientes se listan aparte como "saldo por confirmar".
export async function getBalance() {
  const { data, error } = await supabase
    .from("transactions")
    .select("type, amount, offering_status");

  if (error) throw error;

  let ingresos = 0;
  let egresos = 0;
  let saldoPorConfirmar = 0;
  (data || []).forEach((t) => {
    const monto = Number(t.amount) || 0;
    if (t.offering_status === "pendiente") {
      saldoPorConfirmar += monto;
      return;
    }
    if (t.offering_status === "rechazada") return;
    if (t.type === "ingreso") ingresos += monto;
    else egresos += monto;
  });

  return { ingresos, egresos, balance: ingresos - egresos, saldoPorConfirmar };
}

export async function getTransactions({ limit = 30, offset = 0 } = {}) {
  const { data, error } = await supabase
    .from("transactions")
    .select(
      `
      id,
      type,
      amount,
      currency,
      tx_date,
      created_at,
      description,
      method,
      is_locked,
      class_session_id,
      receipt_url,
      finance_categories (id, name, type)
    `,
    )
    // Últimos primero: días recientes y, dentro del mismo día (tx_date no
    // tiene hora), el movimiento registrado más tarde va arriba.
    .order("tx_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;

  return (data || []).map((t) => ({
    ...t,
    category_name: t.finance_categories?.name || "Sin categoría",
  }));
}

export async function getCategories() {
  const { data, error } = await supabase
    .from("finance_categories")
    .select("id, name, type")
    .order("name", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function insertTransaction({
  type,
  amount,
  category_id,
  description,
  method,
  tx_date,
  receipt_url,
}) {
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      type,
      amount,
      category_id,
      description: description || null,
      method,
      tx_date: tx_date || new Date().toISOString().split("T")[0],
      receipt_url: receipt_url || null,
    })
    .select("id")
    .single();

  if (error) throw error;
  invalidateCache("finance");
  invalidateCache("home");
  invalidateCache("reportes");
  return data;
}

// REQ 3.3: bandeja de ofrendas pendientes de validación (tesorero/admin)
export async function getPendingOfferings() {
  const { data, error } = await supabase
    .from("transactions")
    .select(
      `
      id,
      amount,
      method,
      tx_date,
      description,
      class_session_id,
      finance_categories (name)
    `,
    )
    .eq("offering_status", "pendiente")
    .not("class_session_id", "is", null)
    // Mismo desempate que getTransactions: dentro de un día, lo último
    // registrado aparece primero.
    .order("tx_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  const txs = data || [];
  if (txs.length === 0) return [];

  // Adjuntamos clase y conteos reales (el tesorero ya lee asistencia)
  const { data: resumenes, error: resumenError } = await supabase
    .from("v_session_summary")
    .select("session_id, class_name, session_date, presentes, matriculados")
    .in(
      "session_id",
      txs.map((t) => t.class_session_id),
    );

  if (resumenError) throw resumenError;

  const porSesion = new Map((resumenes || []).map((r) => [r.session_id, r]));

  return txs.map((t) => ({
    ...t,
    category_name: t.finance_categories?.name || "Ofrenda",
    session: porSesion.get(t.class_session_id) || null,
  }));
}

export async function validarOfrenda(transactionId) {
  const { data, error } = await supabase.rpc("validar_ofrenda", {
    p_transaction_id: transactionId,
  });

  if (error) throw error;
  invalidateCache("finance");
  invalidateCache("home");
  invalidateCache("reportes");
  return data;
}

export async function rechazarOfrenda(transactionId) {
  const { data, error } = await supabase.rpc("rechazar_ofrenda", {
    p_transaction_id: transactionId,
  });

  if (error) throw error;
  invalidateCache("finance");
  invalidateCache("home");
  invalidateCache("reportes");
  return data;
}
