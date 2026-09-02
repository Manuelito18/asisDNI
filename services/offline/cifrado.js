// services/offline/cifrado.js — Cifrado AES del payload de la cola offline (SEC-01)
// La clave se genera una vez y se guarda en SecureStore (Keychain/Keystore).
// En web (sin SecureStore) usa una clave efímera en memoria para no romper el flujo.
import * as SecureStore from "expo-secure-store";
import CryptoJS from "crypto-js";

const KEY_STORAGE = "asisdni_offline_key";
let claveMemo = null;

async function claveDisponible() {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

async function obtenerClave() {
  if (claveMemo) return claveMemo;

  const disponible = await claveDisponible();
  if (disponible) {
    try {
      const existente = await SecureStore.getItemAsync(KEY_STORAGE);
      if (existente) {
        claveMemo = existente;
        return existente;
      }
    } catch {
      // seguir y generar una nueva
    }
  }

  const nueva = CryptoJS.lib.WordArray.random(16).toString();
  if (disponible) {
    await SecureStore.setItemAsync(KEY_STORAGE, nueva).catch(() => {});
  }
  claveMemo = nueva;
  return nueva;
}

/** Cifra el payload (objeto) y devuelve texto cifrado. */
export async function cifrarPayload(payload) {
  const clave = await obtenerClave();
  return CryptoJS.AES.encrypt(JSON.stringify(payload), clave).toString();
}

/** Descifra texto cifrado (formato AES default de crypto-js). */
export function descifrarPayload(cifrado, clave) {
  const bytes = CryptoJS.AES.decrypt(cifrado, clave);
  return bytes.toString(CryptoJS.enc.Utf8);
}

export { obtenerClave };
