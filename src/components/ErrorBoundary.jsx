// src/components/ErrorBoundary.jsx — Atrapa errores de render para evitar pantalla blanca.
import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { colors, spacing, radius } from "../theme/tokens";
import logger from "../utils/logger";
import * as SplashScreen from "expo-splash-screen";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Error desconocido" };
  }

  componentDidCatch(error, info) {
    logger.error(error, { componentStack: info?.componentStack });
    SplashScreen.hideAsync().catch(() => {});
  }

  reiniciar = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <View
        style={[styles.container, { backgroundColor: colors.light.background }]}
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: colors.light.errorLight },
          ]}
        >
          <Text style={[styles.iconEmoji, { color: colors.light.error }]}>
            !
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.light.textPrimary }]}>
          Algo salió mal
        </Text>
        <Text style={[styles.subtitle, { color: colors.light.textSecondary }]}>
          Ocurrió un error inesperado. Puedes intentarlo de nuevo.
        </Text>
        <ScrollView
          style={styles.errorBox}
          contentContainerStyle={styles.errorBoxContent}
        >
          <Text style={{ color: colors.light.textTertiary, fontSize: 12 }}>
            {this.state.message}
          </Text>
        </ScrollView>
        <Pressable
          onPress={this.reiniciar}
          accessibilityRole="button"
          accessibilityLabel="Reintentar"
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.light.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.light.onPrimary }]}>
            Reintentar
          </Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.screen * 2,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  iconEmoji: {
    fontSize: 28,
    fontWeight: "800",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  errorBox: {
    maxHeight: 120,
    width: "100%",
    marginBottom: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surfaceVariant,
  },
  errorBoxContent: {
    paddingRight: spacing.md,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: spacing.xxxl,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
