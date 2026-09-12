import { useEffect } from "react";
import { View, Text, Animated, StyleSheet } from "react-native";
import { Icon } from "./Icon";
import { useTheme } from "../../theme/ThemeProvider";
import { useSpringValue } from "../../hooks/animations";
import { useReducedMotion } from "../../lib/motion";
import { formatearMonto, nombreMes } from "../../utils/format";

const MAX_MESES = 6;
const ALTURA_BARRA = 72;

function BarSaldo({ saldo, maxAbs, etiqueta, delay }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useSpringValue(0);

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return undefined;
    }
    const timer = setTimeout(() => setProgress(1), delay);
    return () => clearTimeout(timer);
  }, [reduceMotion, delay, progress, setProgress]);

  const altura = Math.max(
    4,
    Math.round((Math.abs(saldo) / maxAbs) * ALTURA_BARRA),
  );
  const height = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, altura],
  });
  const positivo = saldo >= 0;

  return (
    <View style={styles.col}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        style={[
          styles.valor,
          { color: positivo ? colors.success : colors.error },
        ]}
      >
        {formatearMonto(saldo)}
      </Text>
      <View style={styles.barArea}>
        <Animated.View
          style={{
            width: 18,
            height,
            borderRadius: 6,
            borderCurve: "continuous",
            backgroundColor: positivo ? colors.success : colors.error,
          }}
        />
      </View>
      <Text maxFontSizeMultiplier={1.2} style={styles.mes(colors)}>
        {etiqueta}
      </Text>
    </View>
  );
}

export function TendenciaCard({ meses = [] }) {
  const { colors } = useTheme();

  if (meses.length < 2) return null;

  // getMonthlyFinanceAll llega en orden descendente; invertimos para leer
  // el gráfico de izquierda (más antiguo) a derecha (mes actual).
  const ultimos = meses.slice(0, MAX_MESES).reverse();
  const maxAbs = Math.max(
    1,
    ...ultimos.map((m) => Math.abs(Number(m.saldo_mes) || 0)),
  );

  return (
    <View style={styles.card(colors)}>
      <View style={styles.header}>
        <View style={styles.headerIcon(colors)}>
          <Icon name="chart.bar.fill" size={16} color={colors.primaryDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={1.2} style={styles.titulo(colors)}>
            Tendencia
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={styles.subtitulo(colors)}>
            Saldo de los últimos {ultimos.length} meses
          </Text>
        </View>
      </View>
      <View style={styles.barsRow}>
        {ultimos.map((m, i) => (
          <BarSaldo
            key={m.mes}
            saldo={Number(m.saldo_mes) || 0}
            maxAbs={maxAbs}
            etiqueta={nombreMes(m.mes, { month: "short" })}
            delay={120 + i * 90}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  }),
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  headerIcon: (colors) => ({
    width: 34,
    height: 34,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  }),
  titulo: (colors) => ({
    fontSize: 14.5,
    fontWeight: "700",
    color: colors.textPrimary,
  }),
  subtitulo: (colors) => ({
    fontSize: 11.5,
    color: colors.textTertiary,
    marginTop: 1,
  }),
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },
  col: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  valor: {
    fontSize: 9.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  barArea: {
    height: ALTURA_BARRA,
    justifyContent: "flex-end",
    alignItems: "center",
    width: "100%",
  },
  mes: (colors) => ({
    fontSize: 10,
    fontWeight: "600",
    color: colors.textTertiary,
    textTransform: "capitalize",
  }),
});
