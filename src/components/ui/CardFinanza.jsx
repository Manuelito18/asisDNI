import { View, Text, StyleSheet } from "react-native";
import { Icon } from "./Icon";

const ICON_BY_TITULO = {
  BALANCE: "wallet.pass.fill",
};

export function CardFinanza({
  titulo = "BALANCE",
  monto = "S/ 0",
  subtitle = "",
  color = "#1690BC",
}) {
  const icono = ICON_BY_TITULO[titulo] || "banknotes.fill";

  return (
    <View style={[styles.card, { backgroundColor: color }]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginBottom: 14,
          gap: 8,
        }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: "rgba(255,255,255,0.22)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icono} size={16} color="#FFFFFF" />
        </View>
        <Text
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          style={styles.titulo}
        >
          {titulo}
        </Text>
      </View>
      <Text
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.monto,
          { fontVariant: ["tabular-nums"], letterSpacing: -0.5 },
        ]}
      >
        {monto}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderCurve: "continuous",
    padding: 20,
    width: 190,
    marginRight: 12,
    boxShadow: "0 10px 22px rgba(0,0,0,0.16)",
  },
  titulo: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 11.5,
    letterSpacing: 1.1,
    flexShrink: 1,
    textTransform: "uppercase",
    opacity: 0.95,
  },
  monto: { color: "#FFFFFF", fontSize: 32, fontWeight: "800", marginBottom: 2 },
  subtitle: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    fontWeight: "500",
  },
});
