import { useState } from "react";
import { Animated } from "react-native";

function clampInterpolate(value, inputRange, outputRange) {
  return value.interpolate({
    inputRange,
    outputRange,
    extrapolate: "clamp",
  });
}

export function useScrollParallax({ maxTranslate = 60 } = {}) {
  const [scrollY] = useState(() => new Animated.Value(0));

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true },
  );

  const parallaxStyle = {
    transform: [
      {
        translateY: clampInterpolate(
          scrollY,
          [0, maxTranslate],
          [0, -maxTranslate * 0.5],
        ),
      },
    ],
    opacity: clampInterpolate(scrollY, [0, 140], [1, 0]),
  };

  const heroScale = {
    transform: [{ scale: clampInterpolate(scrollY, [0, 220], [1, 0.94]) }],
  };

  return { onScroll, parallaxStyle, heroScale };
}

export function useScrollFadeHeader({ range = 80 } = {}) {
  const [scrollY] = useState(() => new Animated.Value(0));

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true },
  );

  const headerOpacity = {
    opacity: clampInterpolate(scrollY, [range * 0.4, range], [0, 1]),
  };

  return { onScroll, headerOpacity };
}
