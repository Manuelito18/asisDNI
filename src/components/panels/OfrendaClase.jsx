import { View, Text, TextInput, StyleSheet } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "../ui/Icon";

export function OfrendaClase({ value = "", onChange, disabled }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.card(colors), disabled && { opacity: 0.6 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.successLight,
          }}
        >
          <Icon name="banknotes.fill" size={22} color={colors.success} />
        </View>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 15.5,
            fontWeight: "600",
            color: colors.textPrimary,
          }}
        >
          Ofrenda de la Clase
        </Text>
      </View>

      <View style={styles.inputRow(colors)}>
        <Text
          maxFontSizeMultiplier={1.2}
          style={{
            fontSize: 16,
            fontWeight: "700",
            color: colors.success,
            marginRight: 8,
          }}
        >
          S/
        </Text>
        <TextInput
          style={{
            flex: 1,
            fontSize: 16,
            fontWeight: "500",
            color: colors.textPrimary,
            paddingVertical: 0,
          }}
          value={value}
          onChangeText={onChange}
          editable={!disabled}
          placeholder="Ingrese la ofrenda"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          returnKeyType="done"
          accessibilityLabel="Ofrenda de la clase"
        />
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
    padding: 14,
    marginVertical: 6,
    gap: 12,
  }),
  inputRow: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 13,
    borderCurve: "continuous",
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    minHeight: 48,
  }),
});
