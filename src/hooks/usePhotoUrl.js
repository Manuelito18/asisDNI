import { useEffect, useState } from "react";
import { getImageUrl } from "../../services/supabase/storage";
import logger from "../utils/logger";

const urlCache = new Map();
const TTL_MS = 24 * 60 * 60 * 1000;
const failedCache = new Set();
const RETRY_DELAY_MS = 5_000;

function isAlreadyUsable(path) {
  return (
    typeof path === "string" &&
    (path.startsWith("http://") ||
      path.startsWith("https://") ||
      path.startsWith("file://"))
  );
}

function getCachedUrl(path) {
  const entry = urlCache.get(path);
  if (entry && Date.now() < entry.expiresAt) {
    return entry.url;
  }
  return null;
}

function setCachedUrl(path, url) {
  if (url) {
    urlCache.set(path, { url, expiresAt: Date.now() + TTL_MS });
    failedCache.delete(path);
  }
}

export function usePhotoUrl(path) {
  const [url, setUrl] = useState(() => {
    if (!path) return null;
    if (isAlreadyUsable(path)) return path;
    return getCachedUrl(path);
  });

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      return;
    }

    // URLs remotas (http/https) y locales (file://) ya son utilizables: se
    // devuelven tal cual sin pasar por storage. Esto evita llamadas
    // innecesarias a getImageUrl y el ruido en logs de "Foto no encontrada"
    // cuando un screen aún no ha subido la imagen local al bucket.
    if (isAlreadyUsable(path)) {
      setUrl(path);
      return;
    }

    const cached = getCachedUrl(path);
    if (cached) {
      setUrl(cached);
      return;
    }

    if (failedCache.has(path)) {
      return;
    }

    setUrl(null);
    getImageUrl(path)
      .then((u) => {
        if (active) {
          if (u) {
            setCachedUrl(path, u);
            setUrl(u);
          } else {
            failedCache.add(path);
            setTimeout(() => failedCache.delete(path), RETRY_DELAY_MS);
          }
        }
      })
      .catch((err) => {
        if (active) {
          logger.error("Error inesperado en usePhotoUrl:", err);
        }
      });

    return () => {
      active = false;
    };
  }, [path]);

  return url;
}
