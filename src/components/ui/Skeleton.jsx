import { useEffect, useState } from "react";
import { View, Animated, Easing } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";

export function Skeleton({
  width = "100%",
  height = 16,
  radius = 8,
  circular = false,
  style,
}) {
  const { colors } = useTheme();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [progress]);

  return (
    <Animated.View
      accessibilityRole="none"
      accessibilityLabel="Cargando"
      style={[
        {
          width,
          height,
          borderRadius: circular ? height / 2 : radius,
          backgroundColor: colors.surfaceVariant,
        },
        {
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0.55, 1],
          }),
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard({ lines = 3, avatar = false, style }) {
  const { spacing } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: "transparent",
          borderRadius: 18,
          padding: spacing.card,
          gap: 12,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {avatar && <Skeleton width={48} height={48} circular />}
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="40%" height={12} />
        </View>
      </View>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={`${100 - i * 15}%`} height={12} />
      ))}
    </View>
  );
}
