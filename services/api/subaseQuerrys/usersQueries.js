// services/api/subaseQuerrys/usersQueries.js — Queries de administración de usuarios
// Solo admin/pastor pueden usar estas funciones (RLS lo garantiza en servidor).
import { supabase } from "../../supabase/supabase";
import logger from "../../../src/utils/logger";
import { invalidateCache } from "../../../src/data/queryCache";

/**
 * Actualiza el perfil del usuario actual (full_name, phone, photo_url).
 * Cualquier usuario autenticado puede actualizar su propio perfil (RLS profiles_update_self).
 */
export async function updateProfile(userId, campos) {
  const { error } = await supabase
    .from("profiles")
    .update(campos)
    .eq("id", userId);

  if (error) {
    logger.error("Error actualizando perfil:", error);
    throw error;
  }
  invalidateCache("profile");
  invalidateCache(`profile:${userId}`);
}

/**
 * Crea un usuario (auth + profile) vía RPC admin_create_user.
 * Solo admin/pastor.
 */
export async function createAdminUser({ email, password, full_name, role }) {
  const { data, error } = await supabase.rpc("admin_create_user", {
    p_email: email.trim().toLowerCase(),
    p_password: password,
    p_full_name: full_name.trim(),
    p_role: role,
  });

  if (error) {
    logger.error("Error creando usuario admin:", error);
    throw error;
  }
  invalidateCache("users");
  return data;
}

/**
 * Actualiza un usuario existente vía RPC admin_update_user.
 * Solo admin/pastor. Permite actualizar full_name y/o is_active.
 */
export async function updateAdminUser(userId, { full_name, is_active } = {}) {
  const { data, error } = await supabase.rpc("admin_update_user", {
    p_user_id: userId,
    p_full_name: full_name?.trim(),
    p_is_active: is_active,
  });

  if (error) {
    logger.error("Error actualizando usuario:", error);
    throw error;
  }
  invalidateCache("users");
  return data;
}

/**
 * Obtiene lista de usuarios (profiles) para gestión.
 * Solo admin/pastor (RLS).
 */
export async function getAllUsers() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .order("full_name", { ascending: true });

  if (error) {
    logger.error("Error obteniendo usuarios:", error);
    return [];
  }
  return data || [];
}

/**
 * Maestros/pastores activos (candidatos a titular de clase).
 * Solo admin/pastor (RLS).
 */
export async function getMaestrosDisponibles() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("role", ["maestro", "pastor"])
    .eq("is_active", true);

  if (error) {
    logger.error("Error obteniendo maestros disponibles:", error);
    throw error;
  }
  return data || [];
}

/**
 * Asistentes activos (candidatos a ayudante de clase).
 * Solo admin/pastor (RLS).
 */
export async function getAsistentesDisponibles() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "asistente")
    .eq("is_active", true);

  if (error) {
    logger.error("Error obteniendo asistentes disponibles:", error);
    throw error;
  }
  return data || [];
}
