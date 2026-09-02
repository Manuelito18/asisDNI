import { View, Text } from "react-native";
import Animated, { ZoomIn, FadeOut } from "../../lib/motion";
import { useTheme } from "../../theme/ThemeProvider";

const VARIANTS = {
  success: { bg: "successLight", text: "success" },
  warning: { bg: "warningLight", text: "warning" },
  error: { bg: "errorLight", text: "error" },
  info: { bg: "primaryLight", text: "primaryDark" },
  neutral: { bg: "surfaceVariant", text: "textSecondary" },
};

export function Badge({
  label,
  variant = "neutral",
  size = "md",
  dot = false,
  animated = false,
  style,
}) {
  const { colors } = useTheme();
  const palette = VARIANTS[variant] || VARIANTS.neutral;
  const bgColor = colors[palette.bg];
  const textColor = colors[palette.text];

  const isSmall = size === "sm";
  const fontSize = isSmall ? 10 : 12;
  const paddingH = isSmall ? 8 : 10;
  const paddingV = isSmall ? 3 : 5;

  const content = (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "flex-start",
          backgroundColor: bgColor,
          borderRadius: 999,
          paddingHorizontal: paddingH,
          paddingVertical: paddingV,
          gap: 6,
        },
        style,
      ]}
    >
      {dot && (
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: textColor,
          }}
        />
      )}
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          color: textColor,
          fontSize,
          fontWeight: "700",
          textTransform: "uppercase",
          letterSpacing: 0.4,
        }}
      >
        {label}
      </Text>
    </View>
  );

  if (animated) {
    return (
      <Animated.View
        entering={ZoomIn.springify().damping(14)}
        exiting={FadeOut.duration(120)}
      >
        {content}
      </Animated.View>
    );
  }

  return content;
}
