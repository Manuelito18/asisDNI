import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";

export function useFadeInOut(visible, { duration = 180, scaleTo = 0.98 } = {}) {
  // Valor inicial capturado solo en el montaje; las transiciones posteriores
  // las anima el efecto con `visible`.
  const [progress] = useState(() => new Animated.Value(visible ? 1 : 0));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, duration, progress]);

  const style = {
    opacity: progress,
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [scaleTo, 1],
          extrapolate: "clamp",
        }),
      },
    ],
  };

  return { style, pointerEvents: visible ? "auto" : "none" };
}
