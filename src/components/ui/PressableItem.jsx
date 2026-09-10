import { useCallback, useState } from "react";
import { Pressable, Animated } from "react-native";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export function PressableItem({
  onPress,
  onLongPress,
  haptic = HAPTIC.selection,
  scaleTo = 0.97,
  fadeTo = 1,
  disabled = false,
  accessibilityRole = "button",
  accessibilityLabel,
  style,
  contentStyle,
  children,
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(1));

  const handlePressIn = useCallback(() => {
    if (disabled) return;
    Animated.spring(scale, {
      toValue: scaleTo,
      friction: 8,
      tension: 300,
      useNativeDriver: true,
    }).start();
    Animated.timing(opacity, {
      toValue: fadeTo,
      duration: 90,
      useNativeDriver: true,
    }).start();
    if (haptic) triggerHaptic(haptic);
  }, [disabled, haptic, scaleTo, fadeTo, scale, opacity]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 7,
      tension: 280,
      useNativeDriver: true,
    }).start();
    Animated.timing(opacity, {
      toValue: 1,
      duration: 110,
      useNativeDriver: true,
    }).start();
  }, [scale, opacity]);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      style={style}
    >
      <Animated.View
        style={[contentStyle, { transform: [{ scale }], opacity }]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
