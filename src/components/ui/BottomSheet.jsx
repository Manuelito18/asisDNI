import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  Animated,
  Easing,
  useWindowDimensions,
  PanResponder,
  StyleSheet,
} from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export function BottomSheet({
  visible,
  onClose,
  title,
  heightFraction = 0.6,
  grabber = true,
  children,
}) {
  const { colors, spacing, typography } = useTheme();
  const { height: screenHeight } = useWindowDimensions();

  const sheetHeight = Math.round(screenHeight * heightFraction);
  const hiddenY = sheetHeight + 80;

  const [translateY] = useState(() => new Animated.Value(hiddenY));
  const [backdropOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    translateY.setValue(hiddenY);
    backdropOpacity.setValue(0);
  }, [hiddenY, translateY, backdropOpacity]);

  const close = useMemo(
    () => () => {
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: hiddenY,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) onClose();
      });
    },
    [backdropOpacity, translateY, hiddenY, onClose],
  );

  useEffect(() => {
    if (!visible) return;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        friction: 12,
        tension: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, backdropOpacity, translateY]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => {
          translateY.setValue(Math.max(0, g.dy));
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 120 || g.vy > 0.9) {
            triggerHaptic(HAPTIC.light);
            Animated.timing(translateY, {
              toValue: hiddenY,
              duration: 220,
              useNativeDriver: true,
            }).start(({ finished }) => {
              if (finished) onClose();
            });
          } else {
            Animated.spring(translateY, {
              toValue: 0,
              friction: 10,
              tension: 180,
              useNativeDriver: true,
            }).start();
          }
        },
      }),
    [translateY, hiddenY, onClose],
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={close}
      accessibilityViewIsModal
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            onPress={close}
            accessibilityLabel="Cerrar"
            style={{ flex: 1 }}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet(colors),
            {
              maxHeight: sheetHeight,
              minHeight: Math.min(sheetHeight, 320),
              transform: [{ translateY }],
            },
          ]}
          {...panResponder.panHandlers}
        >
          {grabber && (
            <View
              style={{
                alignSelf: "center",
                width: 42,
                height: 5,
                borderRadius: 3,
                backgroundColor: colors.borderStrong,
                marginTop: 10,
                marginBottom: 6,
              }}
            />
          )}

          {title ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: grabber ? 4 : 14,
                paddingBottom: spacing.md,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                marginBottom: spacing.sm,
              }}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ ...typography.h3, color: colors.textPrimary }}
              >
                {title}
              </Text>
              <Pressable
                onPress={close}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceVariant,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: colors.textSecondary,
                    fontSize: 18,
                    fontWeight: "600",
                  }}
                >
                  ✕
                </Text>
              </Pressable>
            </View>
          ) : null}

          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#000",
  },
  sheet: (colors) => ({
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingBottom: 32,
    boxShadow: "0 -8px 30px rgba(0,0,0,0.18)",
  }),
});
