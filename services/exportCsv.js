import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import logger from "../src/utils/logger";

function escapar(valor) {
  const s = valor == null ? "" : String(valor);
  if (/[;"\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsv(filas, columnas) {
  const header = columnas.map((c) => escapar(c.label)).join(";");
  const body = filas.map((f) =>
    columnas.map((c) => escapar(f[c.key])).join(";"),
  );
  return [header, ...body].join("\r\n");
}

/**
 * Genera el CSV y abre el diálogo de compartir.
 * @returns {Promise<string>} URI del archivo generado
 */
export async function exportCsv(nombre, filas, columnas) {
  const csv = buildCsv(filas, columnas);
  const uri = `${FileSystem.cacheDirectory}${nombre}-${Date.now()}.csv`;

  await FileSystem.writeAsStringAsync(uri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "text/csv",
      dialogTitle: `Exportar ${nombre}`,
      UTI: "public.comma-separated-values-text",
    });
  } else {
    logger.info("Compartir no disponible; CSV en:", uri);
  }

  return uri;
}
