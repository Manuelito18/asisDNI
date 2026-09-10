// src/components/ui/CenterDialog.jsx — Diálogo modal centrado (alternativa a
// Alert.alert) con la estética de la app: tarjeta, icono y acciones apiladas.
import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  Animated,
  StyleSheet,
} from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { Icon } from "./Icon";
import { Button } from "./Button";

export function CenterDialog({
  visible,
  onClose,
  icon = "checkmark.circle.fill",
  iconColor = "success",
  title,
  message,
  actions = [],
  dismissable = true,
}) {
  const { colors, radius } = useTheme();

  const [scale] = useState(() => new Animated.Value(0.92));
  const [backdropOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    scale.setValue(0.92);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, scale, backdropOpacity]);

  const close = useMemo(
    () => () => {
      if (!dismissable || !onClose) return;
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onClose();
      });
    },
    [dismissable, onClose, backdropOpacity],
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
    >
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Cerrar diálogo"
        />
        <Animated.View
          style={[styles.card(colors, radius), { transform: [{ scale }] }]}
        >
          <View style={styles.iconCircle(colors, iconColor)}>
            <Icon name={icon} size={28} color={colors[iconColor]} />
          </View>
          {title ? (
            <Text
              maxFontSizeMultiplier={1.3}
              style={styles.title(colors)}
              accessibilityRole="header"
            >
              {title}
            </Text>
          ) : null}
          {message ? (
            <Text maxFontSizeMultiplier={1.3} style={styles.message(colors)}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {actions.map((a, i) => (
              <Button
                key={a.label}
                label={a.label}
                onPress={a.onPress}
                variant={a.variant || (i === 0 ? "primary" : "ghost")}
                leftIcon={a.leftIcon}
                fullWidth
                style={i > 0 ? { marginTop: 10 } : undefined}
              />
            ))}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: (colors, radius) => ({
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
  }),
  iconCircle: (colors, iconColor) => ({
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    backgroundColor: colors[`${iconColor}Light`] || colors.primaryLight,
  }),
  title: (colors) => ({
    fontSize: 18,
    fontWeight: "800",
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.2,
  }),
  message: (colors) => ({
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  }),
  actions: {
    width: "100%",
    marginTop: 20,
  },
});
