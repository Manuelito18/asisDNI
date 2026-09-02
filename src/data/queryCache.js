const cache = new Map();

export function readCache(key) {
  return cache.get(key)?.data;
}

export function readCacheTimestampMs(key) {
  return cache.get(key)?.timestamp || 0;
}

export function writeCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
}

export function invalidateCache(keyOrPrefix) {
  if (cache.has(keyOrPrefix)) {
    cache.delete(keyOrPrefix);
    return;
  }
  for (const k of [...cache.keys()]) {
    if (k.startsWith(`${keyOrPrefix}:`)) cache.delete(k);
  }
}

export function clearCache() {
  cache.clear();
}

export async function cachedFetch(
  key,
  fetchFn,
  { force = false, ttlMs = 300_000 } = {},
) {
  const now = Date.now();
  const entry = cache.get(key);
  if (!force && entry && now - entry.timestamp < ttlMs) {
    return entry.data;
  }
  const data = await fetchFn();
  cache.set(key, { data, timestamp: now });
  return data;
}
