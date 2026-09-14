import { Text, View, StyleSheet } from "react-native";
import Animated, { LinearTransition } from "../../lib/motion";
import { useTheme } from "../../theme/ThemeProvider";

export function Estadisticas({ data }) {
  const { colors } = useTheme();
  const total = data[3];

  const items = [
    { label: "TOTAL", value: total, color: colors.textPrimary },
    { label: "P", value: data[0], color: colors.success },
    { label: "T", value: data[1], color: colors.warning },
    { label: "F", value: data[2], color: colors.error },
    { label: "J", value: data[4], color: colors.primary },
  ];

  return (
    <Animated.View
      layout={LinearTransition.springify().damping(20)}
      style={styles.container(colors)}
    >
      {items.map((item) => (
        <View key={item.label} style={styles.cell}>
          <Text
            maxFontSizeMultiplier={1.2}
            style={[
              styles.value,
              { color: item.color, fontVariant: ["tabular-nums"] },
            ]}
          >
            {item.value}
          </Text>
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.label, { color: colors.textTertiary }]}
          >
            {item.label}
          </Text>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: (colors) => ({
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginTop: 16,
  }),
  cell: { alignItems: "center", flex: 1, gap: 2 },
  value: { fontSize: 22, fontWeight: "800" },
  label: {
    fontSize: 10.5,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
