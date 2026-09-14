import { View, Text } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "./Icon";

// Título de sección unificado en TODA la app:
// 13px / 700 / mayúsculas / letterSpacing 1 / textTertiary.
// El slot `right` admite un Badge, un link "VER MÁS" o un contador.
export function SectionTitle({ children, icon, iconColor, right, style }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        {icon ? (
          <Icon
            name={icon}
            size={14}
            color={iconColor || colors.textTertiary}
          />
        ) : null}
        <Text
          maxFontSizeMultiplier={1.2}
          style={{
            fontSize: 13,
            fontWeight: "700",
            letterSpacing: 1,
            textTransform: "uppercase",
            color: colors.textTertiary,
          }}
        >
          {children}
        </Text>
      </View>
      {right || null}
    </View>
  );
}
