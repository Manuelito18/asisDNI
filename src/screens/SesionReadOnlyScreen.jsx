import { View, Text, ActivityIndicator } from "react-native";
import logger from "../utils/logger";
import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { RegistrarAsisScreen } from "./RegistrarAsisScreen";
import { getClassById } from "../../services/api/subaseQuerrys/classQueries";
import { useTheme } from "../theme/ThemeProvider";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Vista de solo lectura de una sesión ya registrada (accesible desde
 * Reportes → módulo Asistencia). Reutiliza RegistrarAsisScreen con
 * readOnly=true para mostrar los datos sin permitir edición.
 * Params: claseId (uuid) y fecha (YYYY-MM-DD).
 */
export function SesionReadOnlyScreen() {
  const { claseId, fecha } = useLocalSearchParams();
  const { colors } = useTheme();

  const paramsValidos =
    UUID_REGEX.test(String(claseId || "")) &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(fecha || ""));

  // Estado inicial derivado de los params: si son inválidos no hay nada que
  // cargar y se muestra el error sin necesidad de un setState en el efecto.
  const [clase, setClase] = useState(null);
  const [cargando, setCargando] = useState(paramsValidos);
  const [error, setError] = useState(!paramsValidos);

  useEffect(() => {
    if (!paramsValidos) return undefined;
    let activo = true;
    (async () => {
      try {
        const data = await getClassById(claseId);
        if (activo) setClase(data);
      } catch (e) {
        logger.error("Error al cargar la clase:", e);
        if (activo) setError(true);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [claseId, paramsValidos]);

  if (cargando) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!clase || error) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
          padding: 24,
        }}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{ color: colors.textSecondary, textAlign: "center" }}
        >
          No se pudo cargar la sesión solicitada.
        </Text>
      </View>
    );
  }

  return <RegistrarAsisScreen clase={clase} readOnly sesionFecha={fecha} />;
}
