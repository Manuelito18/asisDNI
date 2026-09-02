import { useState, useCallback, useRef } from "react";
import { View, Text, TextInput, Animated, Pressable } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { colors as themeColors } from "../../theme/tokens";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";
import { Icon } from "./Icon";

export function InputLogin({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  onRightIconPress,
  value,
  onChangeText,
  multiline = false,
  disabled = false,
  secureTextEntry = false,
  hapticOnFocus = false,
  containerStyle,
  inputStyle,
  accessibilityLabel,
  ...props
}) {
  const { spacing, typography } = useTheme();
  const colors = themeColors.light;
  const [focused, setFocused] = useState(false);
  const ringOpacity = useRef(new Animated.Value(0)).current;

  const handleFocus = useCallback(
    (e) => {
      setFocused(true);
      Animated.timing(ringOpacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();
      if (hapticOnFocus) triggerHaptic(HAPTIC.selection);
      props.onFocus && props.onFocus(e);
    },
    [ringOpacity, hapticOnFocus, props],
  );

  const handleBlur = useCallback(
    (e) => {
      setFocused(false);
      Animated.timing(ringOpacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }).start();
      props.onBlur && props.onBlur(e);
    },
    [ringOpacity, props],
  );

  const hasError = Boolean(error);
  const borderColor = hasError
    ? colors.error
    : focused
      ? colors.primary
      : colors.border;

  return (
    <View style={[{ marginBottom: spacing.md }, containerStyle]}>
      {label ? (
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            ...typography.body,
            fontWeight: "600",
            color: hasError ? colors.error : colors.textPrimary,
            marginBottom: spacing.sm - 2,
          }}
        >
          {label}
        </Text>
      ) : null}

      <View style={{ position: "relative" }}>
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -3,
            left: -3,
            right: -3,
            bottom: -3,
            borderRadius: 17,
            borderWidth: 3,
            borderColor: hasError ? colors.errorLight : colors.primaryLight,
            opacity: ringOpacity,
          }}
        />

        <View
          style={{
            flexDirection: "row",
            alignItems: multiline ? "flex-start" : "center",
            backgroundColor: colors.surface,
            borderRadius: 14,
            borderCurve: "continuous",
            borderWidth: 1.5,
            borderColor,
            paddingHorizontal: 14,
            opacity: disabled ? 0.6 : 1,
            minHeight: multiline ? 100 : 50,
          }}
        >
          {leftIcon ? (
            <View style={{ marginRight: 10, marginTop: multiline ? 14 : 0 }}>
              <Icon
                name={leftIcon}
                size={20}
                color={
                  hasError
                    ? colors.error
                    : focused
                      ? colors.primary
                      : colors.textTertiary
                }
              />
            </View>
          ) : null}

          <TextInput
            value={value}
            onChangeText={onChangeText}
            onFocus={handleFocus}
            onBlur={handleBlur}
            editable={!disabled}
            multiline={multiline}
            textAlignVertical={multiline ? "top" : "center"}
            placeholderTextColor={colors.textTertiary}
            accessibilityLabel={accessibilityLabel || label}
            maxFontSizeMultiplier={1.4}
            style={[
              {
                flex: 1,
                paddingVertical: multiline ? 14 : 12,
                fontSize: 16,
                color: colors.textPrimary,
              },
              inputStyle,
            ]}
            secureTextEntry={secureTextEntry}
            {...props}
          />

          {rightIcon ? (
            <Pressable
              onPress={onRightIconPress}
              hitSlop={8}
              accessibilityRole="button"
              style={{ marginLeft: 10, marginTop: multiline ? 14 : 0 }}
            >
              <Icon name={rightIcon} size={20} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {(hasError || helperText) && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            marginTop: 6,
            paddingHorizontal: 2,
          }}
          accessibilityLiveRegion="polite"
        >
          {hasError && (
            <Icon
              name="exclamationmark.circle.fill"
              size={13}
              color={colors.error}
            />
          )}
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 12.5,
              color: hasError ? colors.error : colors.textSecondary,
              flexShrink: 1,
            }}
          >
            {hasError ? error : helperText}
          </Text>
        </View>
      )}
    </View>
  );
}
