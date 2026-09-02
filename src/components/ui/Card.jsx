import { View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { PressableItem } from "./PressableItem";
import { HAPTIC } from "../../utils/haptics";

const PADDING = {
  none: 0,
  sm: 10,
  md: 16,
  lg: 20,
};

export function Card({
  variant = "elevated",
  padding = "md",
  onPress,
  onLongPress,
  haptic = HAPTIC.selection,
  disabled = false,
  accessibilityLabel,
  style,
  contentStyle,
  children,
}) {
  const { colors, isDark, elevation } = useTheme();
  const pad = PADDING[padding] ?? PADDING.md;

  const surfaceStyle = {
    elevated: {
      backgroundColor: colors.surface,
      boxShadow: isDark ? elevation.level2 : elevation.level1,
      borderWidth: 0,
    },
    outlined: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      boxShadow: elevation.level0,
    },
    filled: {
      backgroundColor: colors.surfaceVariant,
      borderWidth: 0,
      boxShadow: elevation.level0,
    },
  }[variant];

  const base = {
    borderRadius: 18,
    borderCurve: "continuous",
    padding: pad,
    ...surfaceStyle,
  };

  if (onPress) {
    return (
      <PressableItem
        onPress={onPress}
        onLongPress={onLongPress}
        haptic={haptic}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={style}
        contentStyle={[base, contentStyle]}
      >
        {children}
      </PressableItem>
    );
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[base, style, contentStyle]}
    >
      {children}
    </View>
  );
}
