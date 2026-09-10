import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";

export function useShimmer({
  duration = 1100,
  minOpacity = 0.55,
  maxOpacity = 1,
} = {}) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [duration, progress]);

  const shimmerStyle = {
    opacity: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [minOpacity, maxOpacity],
    }),
  };

  return { shimmerStyle };
}
