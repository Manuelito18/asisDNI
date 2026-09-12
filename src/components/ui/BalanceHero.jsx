import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Icon } from "./Icon";
import { AnimatedNumber } from "./AnimatedNumber";
import { formatearMontoDecimal } from "../../utils/format";

// Tintes fijos sobre el degradado azul (legibles en modo claro y oscuro)
const TINT_GREEN = "#A7F3D0";
const TINT_RED = "#FCA5A5";
const TINT_AMBER = "#FDE68A";

function MiniStat({ icono, label, value, color }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statIconWrap}>
        <Icon name={icono} size={15} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={styles.statLabel}
        >
          {label}
        </Text>
        <AnimatedNumber
          value={value}
          prefix="S/ "
          style={[styles.statValue, { color }]}
        />
      </View>
    </View>
  );
}

export function BalanceHero({
  balance = 0,
  ingresosMes = 0,
  egresosMes = 0,
  mesLabel = "",
  saldoPorConfirmar = 0,
  pendingCount = 0,
}) {
  const hayPendiente = Number(saldoPorConfirmar) > 0;

  return (
    <LinearGradient
      colors={["#5db3d2", "#126E8F"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.hero}
    >
      <View style={styles.decorBig} pointerEvents="none" />
      <View style={styles.decorSmall} pointerEvents="none" />

      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={1.2} style={styles.kicker}>
            Balance Total
          </Text>
          <AnimatedNumber value={balance} prefix="S/ " style={styles.monto} />
        </View>
        <View style={styles.iconCircle}>
          <Icon name="wallet.pass.fill" size={26} color="#FFFFFF" />
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.statsRow}>
        <MiniStat
          icono="arrow.trending.up"
          label={`Ingresos${mesLabel ? ` · ${mesLabel}` : ""}`}
          value={Number(ingresosMes) || 0}
          color={TINT_GREEN}
        />
        <MiniStat
          icono="arrow.trending.down"
          label={`Egresos${mesLabel ? ` · ${mesLabel}` : ""}`}
          value={Number(egresosMes) || 0}
          color={TINT_RED}
        />
      </View>

      {hayPendiente && (
        <View style={styles.pendingPill}>
          <Icon name="clock" size={13} color={TINT_AMBER} />
          <Text maxFontSizeMultiplier={1.2} style={styles.pendingText}>
            {`${formatearMontoDecimal(saldoPorConfirmar)} · ${pendingCount} ${
              pendingCount === 1
                ? "ofrenda por validar"
                : "ofrendas por validar"
            }`}
          </Text>
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 24,
    borderCurve: "continuous",
    padding: 20,
    overflow: "hidden",
    boxShadow: "0 12px 28px rgba(18,110,143,0.35)",
  },
  decorBig: {
    position: "absolute",
    top: -56,
    right: -44,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  decorSmall: {
    position: "absolute",
    bottom: -34,
    left: -22,
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  kicker: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  monto: {
    color: "#FFFFFF",
    fontSize: 40,
    fontWeight: "800",
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
    marginTop: 2,
  },
  iconCircle: {
    backgroundColor: "rgba(255,255,255,0.22)",
    padding: 13,
    borderRadius: 18,
    borderCurve: "continuous",
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.18)",
    marginVertical: 16,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  stat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  statIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  statLabel: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 11,
    fontWeight: "600",
  },
  statValue: {
    fontSize: 16.5,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    marginTop: 1,
  },
  pendingPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(253,224,71,0.18)",
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
    marginTop: 14,
  },
  pendingText: {
    color: TINT_AMBER,
    fontSize: 12,
    fontWeight: "700",
  },
});
