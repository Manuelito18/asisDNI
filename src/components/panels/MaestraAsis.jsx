import { View, Text, Switch, StyleSheet } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "../ui/Icon";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export function MaestraAsis({ nombre = "Maestra", value, onToggle, disabled }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.card(colors), disabled && { opacity: 0.6 }]}>
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 23,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: value ? colors.successLight : colors.surfaceVariant,
        }}
      >
        <Icon
          name="person.fill"
          size={22}
          color={value ? colors.success : colors.textTertiary}
        />
      </View>

      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 15.5,
            fontWeight: "600",
            color: colors.textPrimary,
          }}
        >
          Asistencia de Maestra
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}
        >
          {nombre}
        </Text>
      </View>

      <Switch
        value={value}
        onValueChange={(v) => {
          if (!disabled) {
            triggerHaptic(HAPTIC.selection);
            onToggle?.(v);
          }
        }}
        disabled={disabled}
        accessibilityLabel={`Asistencia de la maestra, ${nombre}`}
        accessibilityState={{ disabled }}
        trackColor={{ false: colors.borderStrong, true: colors.success }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginVertical: 6,
  }),
});
