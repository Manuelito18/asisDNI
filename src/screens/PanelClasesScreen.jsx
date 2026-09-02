import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import logger from "../utils/logger";
import Animated, { FadeInDown } from "../lib/motion";
import { Link, useRouter, useFocusEffect } from "expo-router";
import { useState, useCallback } from "react";
import {
  obtenerFechaDayText,
  obtenerFechaNumAnio,
  obtenerProximosDomingos,
} from "../lib/obtenerFechas";
import {
  getClasses,
  getActivePeriod,
} from "../../services/api/subaseQuerrys/classQueries";
import { useAuth } from "../auth/AuthContext";
import { useOffline } from "../offline/OfflineContext";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "../components/ui/Icon";
import { Button } from "../components/ui/Button";
import { SkeletonCard } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";

const ACCIONES = [
  {
    href: "/nuevaClase",
    icon: "plus.circle.fill",
    label: "Nueva Clase",
    rol: ["admin", "pastor"],
    color: "primary",
  },
  {
    href: "/nuevoAlumno",
    icon: "person.badge.plus",
    label: "Nuevo Alumno",
    rol: null,
    color: "success",
  },
];

export function PanelClasesScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { colors, spacing } = useTheme();
  const { estaOffline, pendientes, sincronizando, sincronizar } = useOffline();
  const [classes, setClasses] = useState([]);
  const [periodName, setPeriodName] = useState("");
  const [loading, setLoading] = useState(true);
  const proximosDomingos = obtenerProximosDomingos(5);

  useFocusEffect(
    useCallback(() => {
      async function loadData() {
        try {
          setLoading(true);
          const [clases, period] = await Promise.all([
            getClasses(),
            getActivePeriod(),
          ]);
          setClasses(clases);
          setPeriodName(period?.name || "");
        } catch (error) {
          logger.error("Error cargando panel:", error);
        } finally {
          setLoading(false);
        }
      }
      loadData();
    }, []),
  );

  const gestionarClase = (id) => {
    router.push(`/clases/${id}`);
  };

  const enlacesGestion = [
    { href: "/reportes", icon: "chart.bar.fill", label: "VER REPORTES" },
  ].filter(Boolean);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing.screen,
          paddingTop: spacing.lg,
          paddingBottom: 40,
        }}
      >
        <Animated.View entering={FadeInDown.duration(320)}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 25,
              fontWeight: "800",
              color: colors.textPrimary,
              letterSpacing: -0.5,
            }}
          >
            Gestión de Asistencias
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              fontSize: 13.5,
              fontWeight: "500",
            }}
          >
            {periodName || "Sin periodo activo"}
          </Text>
        </Animated.View>

        {(estaOffline || pendientes > 0) && (
          <Animated.View
            entering={FadeInDown.duration(260)}
            style={[
              styles.syncBanner(colors, estaOffline),
              { marginTop: spacing.lg },
            ]}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontWeight: "800",
                  fontSize: 12.5,
                  letterSpacing: 0.5,
                  color: estaOffline ? colors.warning : colors.primaryDark,
                }}
              >
                {estaOffline
                  ? "SIN CONEXIÓN"
                  : `${pendientes} PENDIENTE${pendientes === 1 ? "" : "S"}`}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{ color: colors.textSecondary, fontSize: 12 }}
              >
                {estaOffline
                  ? "Los registros se guardan localmente."
                  : "Registros por sincronizar."}
              </Text>
            </View>
            {!estaOffline && pendientes > 0 && (
              <Button
                label={sincronizando ? "SYNC..." : "SINCRONIZAR"}
                onPress={sincronizar}
                disabled={sincronizando}
                variant="secondary"
                size="sm"
              />
            )}
          </Animated.View>
        )}

        <Animated.View
          entering={FadeInDown.duration(320).delay(80)}
          style={{ marginTop: spacing.xl }}
        >
          <Link href="/clases" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Iniciar sesión de hoy"
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.hero,
                    { transform: [{ scale: pressed ? 0.98 : 1 }] },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 8,
                    }}
                  >
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={{
                        color: "#e0f2f7",
                        fontWeight: "800",
                        letterSpacing: 1.2,
                        fontSize: 11.5,
                        textTransform: "uppercase",
                      }}
                    >
                      Hoy es {obtenerFechaDayText()}
                    </Text>
                    <Icon
                      name="checkmark.circle.fill"
                      size={26}
                      color="#FFFFFF"
                    />
                  </View>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={{
                      color: "#FFFFFF",
                      fontSize: 23,
                      fontWeight: "800",
                      letterSpacing: -0.3,
                    }}
                  >
                    {obtenerFechaNumAnio()}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={{
                      color: "rgba(255,255,255,0.85)",
                      fontSize: 13.5,
                      marginTop: 4,
                      fontWeight: "500",
                    }}
                  >
                    Toca para iniciar sesión de hoy
                  </Text>
                </View>
              )}
            </Pressable>
          </Link>
        </Animated.View>

        <View style={{ flexDirection: "row", gap: 12, marginTop: spacing.xl }}>
          {ACCIONES.filter((a) => !a.rol || a.rol.includes(profile?.role)).map(
            (a, i) => (
              <Animated.View
                key={a.href}
                entering={FadeInDown.duration(300).delay(140 + i * 70)}
                style={{ flex: 1 }}
              >
                <Link href={a.href} asChild>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={a.label}
                  >
                    {({ pressed }) => (
                      <View
                        style={[
                          styles.quickCard(colors),
                          { transform: [{ scale: pressed ? 0.96 : 1 }] },
                        ]}
                      >
                        <View
                          style={[
                            styles.quickIcon(colors),
                            { backgroundColor: colors[`${a.color}Light`] },
                          ]}
                        >
                          <Icon
                            name={a.icon}
                            size={22}
                            color={colors[a.color]}
                          />
                        </View>
                        <Text
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.2}
                          style={{
                            color: colors.textPrimary,
                            fontWeight: "700",
                            textAlign: "center",
                            fontSize: 13.5,
                          }}
                        >
                          {a.label}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                </Link>
              </Animated.View>
            ),
          )}
        </View>

        <View style={{ gap: 10, marginTop: spacing.xl }}>
          {enlacesGestion.map((item, i) => (
            <Animated.View
              key={item.href + item.label}
              entering={FadeInDown.duration(280).delay(220 + i * 50)}
            >
              <Link href={item.href} asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                >
                  {({ pressed }) => (
                    <View
                      style={[
                        styles.gestionRow(colors),
                        { opacity: pressed ? 0.85 : 1 },
                      ]}
                    >
                      <View style={styles.gestionIcon(colors)}>
                        <Icon
                          name={item.icon}
                          size={17}
                          color={colors.primaryDark}
                        />
                      </View>
                      <Text
                        maxFontSizeMultiplier={1.2}
                        style={{
                          color: colors.textPrimary,
                          fontWeight: "700",
                          fontSize: 13.5,
                          flex: 1,
                        }}
                      >
                        {item.label}
                      </Text>
                      <Icon
                        name="chevron.right"
                        size={15}
                        color={colors.textTertiary}
                      />
                    </View>
                  )}
                </Pressable>
              </Link>
            </Animated.View>
          ))}
        </View>

        <Animated.View
          entering={FadeInDown.duration(300).delay(300)}
          style={{ marginTop: spacing.xxxl }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-end",
              marginBottom: spacing.md,
              paddingHorizontal: 4,
            }}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 13,
                fontWeight: "800",
                letterSpacing: 1,
                textTransform: "uppercase",
                color: colors.textTertiary,
              }}
            >
              Mis clases activas
            </Text>
            <Link href="/clases">
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  color: colors.primary,
                  fontWeight: "700",
                  fontSize: 12,
                }}
              >
                VER TODAS
              </Text>
            </Link>
          </View>

          {loading ? (
            <SkeletonCard lines={2} />
          ) : classes.length === 0 ? (
            <EmptyState
              icon="book.fill"
              title="Sin clases activas"
              description="No hay clases activas en este periodo."
              style={{ paddingVertical: spacing.xl }}
            />
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {classes.map((clase, i) => (
                <Animated.View
                  key={clase.id}
                  entering={FadeInDown.duration(240).delay(
                    Math.min(i * 60, 400),
                  )}
                  style={styles.claseCard(colors)}
                >
                  <View style={[styles.claseIcon(colors)]}>
                    <Icon
                      name="person.2.fill"
                      size={19}
                      color={colors.primaryDark}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    style={{
                      fontWeight: "700",
                      color: colors.textPrimary,
                      fontSize: 15,
                    }}
                  >
                    {clase.name}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={{
                      color: colors.textSecondary,
                      fontSize: 12,
                      marginBottom: 12,
                    }}
                  >
                    {clase.alumnosCount} Alumnos
                  </Text>
                  <Button
                    label="Gestionar"
                    onPress={() => gestionarClase(clase.id)}
                    variant="secondary"
                    size="sm"
                    fullWidth
                  />
                </Animated.View>
              ))}
            </View>
          )}
        </Animated.View>

        <Animated.View
          entering={FadeInDown.duration(300).delay(360)}
          style={[styles.domingosCard(colors), { marginTop: spacing.xxxl }]}
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textPrimary,
              fontWeight: "800",
              marginBottom: spacing.lg,
              fontSize: 13,
              letterSpacing: 1,
            }}
          >
            PRÓXIMOS DOMINGOS
          </Text>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            {proximosDomingos.map((d, i) => (
              <View
                key={i}
                style={[
                  styles.domingoCell,
                  d.esHoy && styles.domingoHoy(colors),
                  d.esProximo && styles.domingoProximo(colors),
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{
                    fontWeight: "700",
                    fontVariant: ["tabular-nums"],
                    color: d.esHoy
                      ? "#FFFFFF"
                      : d.esProximo
                        ? colors.primaryDark
                        : colors.textSecondary,
                    fontSize: 14,
                  }}
                >
                  {d.dia}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{
                    fontSize: 10,
                    color: d.esHoy
                      ? "rgba(255,255,255,0.85)"
                      : d.esProximo
                        ? colors.primaryDark
                        : colors.textTertiary,
                  }}
                >
                  {d.mes}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  syncBanner: (colors, offline) => ({
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: offline ? "rgba(217,119,6,0.35)" : "rgba(22,144,188,0.35)",
    backgroundColor: offline ? colors.warningLight : colors.primaryLight,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  }),
  hero: {
    backgroundColor: "#1690BC",
    borderRadius: 24,
    borderCurve: "continuous",
    padding: 24,
    boxShadow: "0 12px 26px rgba(22,144,188,0.35)",
  },
  quickCard: (colors) => ({
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  }),
  quickIcon: (colors) => ({
    padding: 12,
    borderRadius: 999,
  }),
  gestionRow: (colors) => ({
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    borderRadius: 16,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
  }),
  gestionIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    padding: 9,
    borderRadius: 999,
    marginRight: 12,
  }),
  claseCard: (colors) => ({
    flexGrow: 1,
    minWidth: "46%",
    maxWidth: "48%",
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
  }),
  claseIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    alignSelf: "flex-start",
    padding: 9,
    borderRadius: 12,
    marginBottom: 10,
  }),
  domingosCard: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  }),
  domingoCell: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    minWidth: 52,
  },
  domingoHoy: (colors) => ({
    backgroundColor: colors.primary,
    boxShadow: `0 6px 14px ${colors.primary}55`,
  }),
  domingoProximo: (colors) => ({
    backgroundColor: colors.primaryLight,
    borderWidth: 1.5,
    borderColor: colors.primary,
  }),
});
