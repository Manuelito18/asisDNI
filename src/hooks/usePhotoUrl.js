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

function resolveSync(p) {
  if (!p) return null;
  if (isAlreadyUsable(p)) return p;
  return getCachedUrl(p);
}

export function usePhotoUrl(path) {
  // Estado { path, url }: al cambiar `path` se ajusta durante el render
  // (patrón de React para derivar estado de props). Las URLs http/https/file
  // y las cacheadas se resuelven en sincronía; el efecto solo firma las
  // rutas de storage que lo requieren, evitando llamadas innecesarias.
  const [state, setState] = useState(() => ({
    path,
    url: resolveSync(path),
  }));

  if (state.path !== path) {
    setState({ path, url: resolveSync(path) });
  }

  useEffect(() => {
    let active = true;
    if (
      !path ||
      isAlreadyUsable(path) ||
      getCachedUrl(path) ||
      failedCache.has(path)
    ) {
      return undefined;
    }

    getImageUrl(path)
      .then((u) => {
        if (!active) return;
        if (u) {
          setCachedUrl(path, u);
          setState((s) => (s.path === path ? { path, url: u } : s));
        } else {
          failedCache.add(path);
          setTimeout(() => failedCache.delete(path), RETRY_DELAY_MS);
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

  return state.url;
}
