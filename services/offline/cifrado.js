// services/offline/cifrado.js — Cifrado AES del payload de la cola offline (SEC-01)
// AES-256-GCM (@noble/ciphers): cifrado autenticado, reemplazo mantenido de
// crypto-js. La clave se genera una vez y se guarda en SecureStore
// (Keychain/Keystore). En web (sin SecureStore) usa una clave efímera en
// memoria para no romper el flujo. Los payloads llevan prefijo "v2:"; los
// anteriores (crypto-js, sin prefijo) no son descifrables y se marcan como
// error en la cola para que el usuario los regenere.
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { gcm } from "@noble/ciphers/aes.js";
import { encode as b64encode, decode as b64decode } from "base64-arraybuffer";

const KEY_STORAGE = "asisdni_offline_key_v2";
const NONCE_LEN = 12;
const KEY_LEN = 32;

let claveMemo = null;

function toHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function claveDisponible() {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Devuelve la clave de 32 bytes (hex en reposo, Uint8Array en memoria). */
async function obtenerClave() {
  if (claveMemo) return claveMemo;

  const disponible = await claveDisponible();
  let hex = null;
  if (disponible) {
    try {
      const existente = await SecureStore.getItemAsync(KEY_STORAGE);
      if (existente && existente.length === KEY_LEN * 2) hex = existente;
    } catch {
      // seguir y generar una nueva
    }
  }

  if (!hex) {
    hex = toHex(Crypto.getRandomBytes(KEY_LEN));
    if (disponible) {
      await SecureStore.setItemAsync(KEY_STORAGE, hex).catch(() => {});
    }
  }

  claveMemo = fromHex(hex);
  return claveMemo;
}

/** Cifra el payload (objeto) y devuelve texto "v2:" + base64(nonce||ct||tag). */
export async function cifrarPayload(payload) {
  const clave = await obtenerClave();
  const nonce = Crypto.getRandomBytes(NONCE_LEN);
  const plano = new TextEncoder().encode(JSON.stringify(payload));
  const cifrado = gcm(clave, nonce).encrypt(plano);
  const salida = new Uint8Array(nonce.length + cifrado.length);
  salida.set(nonce, 0);
  salida.set(cifrado, nonce.length);
  return `v2:${b64encode(salina)}`;
}

/** Descifra un payload "v2:"; lanza si el formato es anterior o inválido. */
export function descifrarPayload(cifrado, clave) {
  if (typeof cifrado !== "string" || !cifrado.startsWith("v2:")) {
    throw new Error("Formato de cifrado no soportado (anterior a AES-GCM).");
  }
  const bytes = new Uint8Array(b64decode(cifrado.slice(3)));
  const nonce = bytes.subarray(0, NONCE_LEN);
  const cuerpo = bytes.subarray(NONCE_LEN);
  const plano = gcm(clave, nonce).decrypt(cuerpo);
  return new TextDecoder().decode(plano);
}

export { obtenerClave };
