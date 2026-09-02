// src/screens/CompleteScreen.jsx
import { View, Text, StyleSheet } from "react-native";
import Animated, { ZoomIn, FadeInDown, FadeInUp } from "../lib/motion";
import { Icon } from "../components/ui/Icon";
import { useRouter } from "expo-router";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "../components/ui/Button";
import { formatearFecha } from "../utils/fechas";
import { formatearMonto } from "../utils/format";

export function CompleteScreen({ resumen = null }) {
  const router = useRouter();
  const { colors, spacing } = useTheme();

  const regresar = () => {
    router.replace("/");
  };

  const filas = [
    {
      label: "FECHA",
      value: resumen?.fecha ? formatearFecha(resumen.fecha) : "—",
    },
    {
      label: "ASISTENCIA TOTAL",
      value: resumen ? `${resumen.presentes} de ${resumen.total}` : "—",
    },
    {
      label: "JUSTIFICADOS",
      value: resumen ? `${resumen.justificados ?? 0}` : "—",
    },
    {
      label: "OFRENDA TOTAL",
      value: resumen ? formatearMonto(resumen.ofrenda) : "—",
    },
  ];

  return (
    <View style={styles.container(colors)}>
      <Animated.View
        entering={FadeInUp.springify().damping(18)}
        style={styles.card(colors)}
      >
        <View style={{ alignItems: "center", marginBottom: spacing.xl }}>
          <Animated.View
            entering={ZoomIn.springify().damping(12).delay(150)}
            style={styles.checkCircle(colors)}
          >
            <Icon
              name="checkmark.circle.fill"
              size={54}
              color={colors.success}
            />
          </Animated.View>

          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 23,
              fontWeight: "800",
              color: colors.textPrimary,
              textAlign: "center",
              marginTop: spacing.lg,
              letterSpacing: -0.3,
            }}
          >
            ¡Registro Guardado!
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              textAlign: "center",
              marginTop: 6,
              fontSize: 14.5,
            }}
          >
            {resumen?.clase
              ? `El registro de ${resumen.clase} se guardó correctamente`
              : "El registro se ha guardado correctamente"}
          </Text>
        </View>

        {resumen?.offline && (
          <Animated.View
            entering={FadeInDown.delay(400)}
            style={styles.offlineBanner(colors)}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: colors.warning,
                fontSize: 12.5,
                fontWeight: "600",
                textAlign: "center",
              }}
            >
              Guardado sin conexión: se sincronizará automáticamente cuando
              vuelva la red.
            </Text>
          </Animated.View>
        )}

        <Animated.View
          entering={FadeInDown.duration(320).delay(250)}
          style={styles.resumenBox(colors)}
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 15.5,
              fontWeight: "700",
              color: colors.textPrimary,
              textAlign: "center",
              marginBottom: spacing.lg,
            }}
          >
            Último Registro Guardado
          </Text>
          <View style={{ gap: spacing.md }}>
            {filas.map((f) => (
              <View key={f.label} style={styles.fila}>
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{
                    color: colors.textSecondary,
                    fontWeight: "600",
                    fontSize: 12.5,
                    letterSpacing: 0.4,
                  }}
                >
                  {f.label}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{
                    color: colors.textPrimary,
                    fontWeight: "700",
                    fontSize: 14,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {f.value}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>

        <Button
          label="VOLVER AL INICIO"
          onPress={regresar}
          fullWidth
          size="lg"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: (colors) => ({
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  }),
  card: (colors) => ({
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: 26,
    borderCurve: "continuous",
    padding: 28,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: "0 20px 44px rgba(0,0,0,0.14)",
  }),
  checkCircle: (colors) => ({
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.successLight,
  }),
  offlineBanner: (colors) => ({
    backgroundColor: colors.warningLight,
    borderRadius: 14,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 20,
  }),
  resumenBox: (colors) => ({
    backgroundColor: colors.background,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    marginBottom: 24,
  }),
  fila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
