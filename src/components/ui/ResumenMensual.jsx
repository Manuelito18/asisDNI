import { useEffect } from "react";
import { View, Text, Animated, StyleSheet } from "react-native";
import { Badge } from "./Badge";
import { useTheme } from "../../theme/ThemeProvider";
import { useSpringValue } from "../../hooks/animations";
import { useReducedMotion } from "../../lib/motion";
import { formatearMonto, nombreMes } from "../../utils/format";

function FilaMes({ mes, max, delay }) {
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

  const ingresos = Number(mes.ingresos) || 0;
  const egresos = Number(mes.egresos) || 0;
  const saldo = Number(mes.saldo_mes) || 0;
  const escala = max > 0 ? max : 1;
  return (
    <View style={styles.row(colors)}>
      <View style={styles.rowTop}>
        <Text maxFontSizeMultiplier={1.3} style={styles.mes(colors)}>
          {nombreMes(mes.mes)}
        </Text>
        <Badge
          label={formatearMonto(saldo)}
          variant={saldo >= 0 ? "success" : "error"}
          size="sm"
          dot
        />
      </View>
      <View style={styles.track(colors)}>
        <Animated.View
          style={{
            width: "100%",
            height: "100%",
            flexDirection: "row",
            gap: 2,
            transform: [{ scaleX: progress }],
            transformOrigin: "0% 50%",
          }}
        >
          <View
            style={{
              width: `${(ingresos / escala) * 100}%`,
              borderRadius: 4,
              backgroundColor: colors.success,
            }}
          />
          <View
            style={{
              width: `${(egresos / escala) * 100}%`,
              borderRadius: 4,
              backgroundColor: colors.error,
            }}
          />
        </Animated.View>
      </View>
      <View style={styles.rowBottom}>
        <Text
          maxFontSizeMultiplier={1.2}
          style={[styles.monto, { color: colors.success }]}
        >
          +{formatearMonto(ingresos)}
        </Text>
        <Text
          maxFontSizeMultiplier={1.2}
          style={[styles.monto, { color: colors.error }]}
        >
          –{formatearMonto(egresos)}
        </Text>
      </View>
    </View>
  );
}

export function ResumenMensual({ meses = [] }) {
  const { spacing } = useTheme();

  // Escala global = mayor suma (ingresos + egresos) entre meses, para que
  // las barras apiladas sean comparables mes a mes.
  const max = Math.max(
    1,
    ...meses.map((m) => (Number(m.ingresos) || 0) + (Number(m.egresos) || 0)),
  );

  return (
    <View style={{ gap: spacing.md }}>
      {meses.map((m, i) => (
        <FilaMes key={m.mes} mes={m} max={max} delay={100 + i * 70} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  }),
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mes: (colors) => ({
    fontSize: 14.5,
    fontWeight: "700",
    color: colors.textPrimary,
    textTransform: "capitalize",
  }),
  track: (colors) => ({
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.surfaceVariant,
    overflow: "hidden",
    padding: 1,
  }),
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  monto: {
    fontSize: 12.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
