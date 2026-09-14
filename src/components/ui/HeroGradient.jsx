import { View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

// Degradado de marca: el mismo azul en TODAS las pantallas (Inicio,
// Clases, Finanzas, Perfil). Centralizado aquí para que ningún hero
// diverja en colores, radio, sombra o decoraciones.
export const HERO_GRADIENT_COLORS = ["#5db3d2", "#126E8F"];

export function HeroGradient({ children, style }) {
  return (
    <LinearGradient
      colors={HERO_GRADIENT_COLORS}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, style]}
    >
      <View style={styles.decorBig} pointerEvents="none" />
      <View style={styles.decorSmall} pointerEvents="none" />
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 24,
    borderCurve: "continuous",
    padding: 20,
    overflow: "hidden",
    boxShadow: "0 12px 28px rgba(18,110,143,0.35)",
  },
  decorBig: {
    position: "absolute",
    top: -56,
    right: -44,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  decorSmall: {
    position: "absolute",
    bottom: -34,
    left: -22,
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
});
