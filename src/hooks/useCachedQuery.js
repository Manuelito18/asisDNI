import { useCallback } from "react";
import { cachedFetch } from "../data/queryCache";

/**
 * @param {string}
 * @param {Function}
 * @param {number}
 * @returns {Function}
 */
export function useCachedQuery(queryKey, fetchFn, ttlMs = 300_000) {
  const execute = useCallback(
    (force = false) => cachedFetch(queryKey, fetchFn, { force, ttlMs }),
    [queryKey, fetchFn, ttlMs],
  );

  return execute;
}
