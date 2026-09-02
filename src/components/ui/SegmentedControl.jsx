import { useState, useEffect, useCallback, useRef } from "react";
import { View, Text, Pressable, Animated } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export function SegmentedControl({
  options,
  value,
  onChange,
  fullWidth = true,
  haptic = HAPTIC.selection,
  style,
}) {
  const { colors, isDark, elevation } = useTheme();
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const position = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    if (options.length < 2) return;
    Animated.spring(position, {
      toValue: activeIndex,
      friction: 16,
      tension: 220,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, options.length, position]);

  const segmentWidth = containerWidth / options.length;
  const translateX =
    containerWidth > 0 && options.length > 1
      ? position.interpolate({
          inputRange: options.map((_, i) => i),
          outputRange: options.map((_, i) => i * segmentWidth),
          extrapolate: "clamp",
        })
      : 0;

  const handleLayout = useCallback((e) => {
    setContainerWidth(e.nativeEvent.layout.width);
  }, []);

  return (
    <View
      onLayout={handleLayout}
      style={[
        {
          flexDirection: "row",
          backgroundColor: colors.surfaceVariant,
          borderRadius: 14,
          borderCurve: "continuous",
          padding: 4,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        style,
      ]}
      accessibilityRole="tablist"
    >
      {containerWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 4,
              left: 4,
              width: segmentWidth,
              bottom: 4,
              borderRadius: 10,
              borderCurve: "continuous",
              backgroundColor: colors.surface,
              boxShadow: isDark ? elevation.level1 : elevation.level2,
            },
            translateX !== 0 ? { transform: [{ translateX }] } : null,
          ]}
        />
      )}

      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (haptic) triggerHaptic(haptic);
              onChange && onChange(option.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={option.label}
            style={{
              flex: fullWidth ? 1 : undefined,
              paddingHorizontal: fullWidth ? 0 : 16,
              paddingVertical: 9,
              alignItems: "center",
              justifyContent: "center",
              minWidth: fullWidth ? undefined : 80,
            }}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              style={{
                fontSize: 13.5,
                fontWeight: isActive ? "700" : "500",
                color: isActive ? colors.textPrimary : colors.textSecondary,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
