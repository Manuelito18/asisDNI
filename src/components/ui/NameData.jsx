import { Text, View } from "react-native";
import { obtenerFecha } from "../../lib/obtenerFechas";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "../ui/Icon";

export function NameData({ clase, fechaTexto }) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={{ marginTop: spacing.md }}>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          fontSize: 24,
          fontWeight: "800",
          color: colors.textPrimary,
          letterSpacing: -0.3,
        }}
      >
        {clase?.name || "Clase"}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          marginTop: 6,
        }}
      >
        <Icon name="calendar" size={15} color={colors.textTertiary} />
        <Text
          maxFontSizeMultiplier={1.3}
          style={{ ...typography.body, color: colors.textSecondary }}
        >
          {fechaTexto || obtenerFecha()}
        </Text>
      </View>
    </View>
  );
}
