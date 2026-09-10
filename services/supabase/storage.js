import * as FileSystem from "expo-file-system/legacy";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { decode as decodeBase64 } from "base64-arraybuffer";
import { supabase } from "./supabase";
import logger from "../../src/utils/logger";

export function getBucketAndPath(fullPath) {
  if (!fullPath) return null;
  const [bucket, ...rest] = fullPath.split("/");
  if (!bucket || rest.length === 0) return null;
  return { bucket, path: rest.join("/") };
}

/**
 * Comprime una imagen local (máx. 800px, JPEG q0.5) devolviendo la URI del
 * archivo comprimido, o la URI original si falla la manipulación.
 */
async function comprimirImagen(uri) {
  try {
    const resultado = await manipulateAsync(uri, [{ resize: { width: 800 } }], {
      compress: 0.5,
      format: SaveFormat.JPEG,
    });
    return resultado.uri;
  } catch (err) {
    logger.error("Error comprimiendo imagen:", err);
    return uri;
  }
}

/**
 * Sube una imagen local a un bucket privado.
 * @returns {string|null} ruta completa "bucket/carpeta/archivo" (guardar en photo_url) o null
 */
export async function uploadToBucket(bucket, folder, uri) {
  try {
    const uriComprimida = await comprimirImagen(uri);
    const fileName = `${Date.now()}.jpg`;
    const path = folder ? `${folder}/${fileName}` : fileName;
    const base64 = await FileSystem.readAsStringAsync(uriComprimida, {
      encoding: "base64",
    });

    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, decodeBase64(base64), {
        contentType: "image/jpeg",
        upsert: true,
      });

    if (error) throw error;
    return `${bucket}/${path}`;
  } catch (err) {
    logger.error("Error Storage:", err);
    return null;
  }
}

/**
 * Devuelve una URL descargable.
 * Si `path` ya es una URL completa la devuelve tal cual.
 * Si el archivo no existe en storage, retorna null sin generar log de error
 * (es un caso esperado cuando un registro tiene photo_url apuntando a un
 * archivo que nunca se subió o fue eliminado).
 */
export async function getImageUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path;

  const parsed = getBucketAndPath(path);
  if (!parsed) return null;

  const { data, error } = await supabase.storage
    .from(parsed.bucket)
    .createSignedUrl(parsed.path, 60 * 60 * 24);

  if (error) {
    // "Object not found" es esperado: el path en BD no tiene archivo en storage.
    // No loguear como error para evitar ruido en consola.
    const msg = `${error.message || ""} ${error.error || ""}`.toLowerCase();
    const isNotFound =
      msg.includes("not found") ||
      msg.includes("objectnotfound") ||
      error.statusCode === 404;
    if (isNotFound) {
      logger.debug(`Foto no encontrada en storage: ${path}`);
    } else {
      logger.error("Error al firmar URL:", error);
    }
    return null;
  }
  return data?.signedUrl || null;
}

/**
 * Elimina todas las fotos del bucket privado "student-photos" que viven en la
 * carpeta <studentId>/. DEBE llamarse ANTES de eliminar al alumno en BD: la
 * política RLS de lectura usa can_view_student(path_uuid) y dejaría de ver
 * los objetos una vez borrada la fila del alumno.
 * Best-effort: si la lista o el borrado fallan, solo quedan objetos huérfanos
 * inofensivos (RLS restringe su lectura) y se loguea la incidencia.
 * @param {string} studentId
 */
export async function removeStudentPhotos(studentId) {
  if (!studentId) return;
  try {
    const { data: files, error: listError } = await supabase.storage
      .from("student-photos")
      .list(String(studentId), { limit: 100 });

    if (listError) {
      logger.warn("No se pudo listar fotos del alumno:", listError.message);
      return;
    }
    if (!files || files.length === 0) return;

    const paths = files.map((f) => `${studentId}/${f.name}`);
    const { error: removeError } = await supabase.storage
      .from("student-photos")
      .remove(paths);

    if (removeError) {
      logger.warn(
        "No se pudieron borrar fotos del alumno:",
        removeError.message,
      );
    }
  } catch (err) {
    logger.warn("Error limpiando fotos del alumno:", err?.message);
  }
}

//la verda esta wea la hizo el gpt, ni mas o menos le pero xd
