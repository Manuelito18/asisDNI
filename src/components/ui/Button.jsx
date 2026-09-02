import { Text, ActivityIndicator } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { HAPTIC } from "../../utils/haptics";
import { Icon } from "./Icon";
import { PressableItem } from "./PressableItem";

const VARIANTS = {
  primary: "primary",
  secondary: "secondary",
  outline: "outline",
  ghost: "ghost",
  destructive: "destructive",
};

const SIZES = {
  sm: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    fontSize: 13,
    iconSize: 16,
    gap: 6,
    minHeight: 36,
  },
  md: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    fontSize: 15,
    iconSize: 18,
    gap: 8,
    minHeight: 48,
  },
  lg: {
    paddingVertical: 16,
    paddingHorizontal: 26,
    fontSize: 17,
    iconSize: 22,
    gap: 10,
    minHeight: 56,
  },
};

export function Button({
  label,
  onPress,
  variant = VARIANTS.primary,
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  haptic = HAPTIC.light,
  accessibilityLabel,
  style,
}) {
  const { colors } = useTheme();
  const s = SIZES[size] || SIZES.md;

  const paletteByVariant = {
    primary: {
      backgroundColor: colors.primary,
      textColor: colors.onPrimary,
      borderWidth: 0,
      borderColor: "transparent",
    },
    secondary: {
      backgroundColor: colors.surfaceVariant,
      textColor: colors.textPrimary,
      borderWidth: 0,
      borderColor: "transparent",
    },
    outline: {
      backgroundColor: "transparent",
      textColor: colors.primary,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
    },
    ghost: {
      backgroundColor: "transparent",
      textColor: colors.primary,
      borderWidth: 0,
      borderColor: "transparent",
    },
    destructive: {
      backgroundColor: colors.error,
      textColor: "#FFFFFF",
      borderWidth: 0,
      borderColor: "transparent",
    },
  };

  const palette = paletteByVariant[variant] || paletteByVariant.primary;
  const isDisabled = disabled || loading;

  return (
    <PressableItem
      onPress={onPress}
      haptic={haptic}
      disabled={isDisabled}
      scaleTo={isDisabled ? 1 : 0.97}
      fadeTo={isDisabled ? 1 : 0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        fullWidth && { alignSelf: "stretch" },
        { opacity: isDisabled ? 0.5 : 1 },
        style,
      ]}
      contentStyle={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: s.gap,
        paddingVertical: s.paddingVertical,
        paddingHorizontal: s.paddingHorizontal,
        minHeight: s.minHeight,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: palette.backgroundColor,
        borderWidth: palette.borderWidth,
        borderColor: palette.borderColor,
      }}
    >
      {loading ? (
        <ActivityIndicator color={palette.textColor} size="small" />
      ) : (
        <>
          {leftIcon ? (
            <Icon name={leftIcon} size={s.iconSize} color={palette.textColor} />
          ) : null}
          <Text
            style={{
              color: palette.textColor,
              fontSize: s.fontSize,
              fontWeight: "600",
            }}
            maxFontSizeMultiplier={1.4}
          >
            {label}
          </Text>
          {rightIcon ? (
            <Icon
              name={rightIcon}
              size={s.iconSize}
              color={palette.textColor}
            />
          ) : null}
        </>
      )}
    </PressableItem>
  );
}
