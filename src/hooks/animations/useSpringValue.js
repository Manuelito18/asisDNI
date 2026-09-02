import { useCallback, useRef } from "react";
import { Animated } from "react-native";

const DEFAULT_SPRING = { damping: 20, stiffness: 260 };

export function useSpringValue(initial = 0, config = DEFAULT_SPRING) {
  const value = useRef(new Animated.Value(initial)).current;

  const setValue = useCallback(
    (target) => {
      Animated.spring(value, {
        toValue: target,
        friction: Math.max(5, Math.min(30, config.damping)),
        tension: config.stiffness,
        useNativeDriver: true,
      }).start();
    },
    [value, config],
  );

  return [value, setValue];
}
