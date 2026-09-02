import { NuevoAlumnoScreen } from "../../src/screens/NuevoAlumnoScreen";
import { useLocalSearchParams } from "expo-router";
import { View, Text, ActivityIndicator } from "react-native";
import { useEffect, useState } from "react";
import { getMemberFull } from "../../services/api/subaseQuerrys/membersQueries";
import { useTheme } from "../../src/theme/ThemeProvider";
import logger from "../../src/utils/logger";

export default function NuevoAlumno() {
  const params = useLocalSearchParams();
  const { colors } = useTheme();
  const [member, setMember] = useState(null);
  const [cargando, setCargando] = useState(Boolean(params.studentId));
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;
    if (!params.studentId) return;
    (async () => {
      try {
        const data = await getMemberFull(params.studentId);
        if (activo) {
          setMember(
            data
              ? {
                  ...data,
                  class_id: data.enrollments?.[0]?.classes?.id || null,
                }
              : null,
          );
        }
      } catch (e) {
        logger.error("Error al cargar el alumno:", e);
        if (activo) setError(true);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [params.studentId]);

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
        <ActivityIndicator size="large" color={colors.primaryDark} />
      </View>
    );
  }

  if (params.studentId && (!member || error)) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
          padding: 20,
        }}
      >
        <Text style={{ color: colors.textPrimary }}>
          Error: no se pudo cargar el alumno.
        </Text>
      </View>
    );
  }

  return <NuevoAlumnoScreen member={member} />;
}
