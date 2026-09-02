import { Text, View, Pressable, StyleSheet, ScrollView } from "react-native";
import logger from "../utils/logger";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useFocusEffect } from "expo-router";
import Animated, { FadeInDown } from "../lib/motion";
import { useState, useCallback, memo } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getMembersCount } from "../../services/api/subaseQuerrys/membersQueries";
import {
  getMonthlyFinance,
  getAttendanceSummary,
} from "../../services/api/subaseQuerrys/offeringsQueries";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "../components/ui/Icon";
import { AnimatedNumber } from "../components/ui/AnimatedNumber";
import { Skeleton } from "../components/ui/Skeleton";
import { useStaggeredEntrance, useScrollParallax } from "../hooks/animations";
import { useCachedQuery } from "../hooks/useCachedQuery";

const HeroCard = memo(function HeroCard({ members, loading }) {
  const entrance = useStaggeredEntrance(0);

  return (
    <Animated.View entering={entrance}>
      <Link href="(miembros)" asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver miembros activos"
        >
          {({ pressed }) => (
            <LinearGradient
              colors={["#5db3d2", "#126E8F"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 22,
                borderCurve: "continuous",
                padding: 20,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                transform: [{ scale: pressed ? 0.98 : 1 }],
                boxShadow: "0 10px 24px rgba(18,110,143,0.35)",
              }}
            >
              <View style={{ gap: 2 }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{
                    color: "#e0f2f7",
                    fontSize: 13,
                    fontWeight: "600",
                    textTransform: "uppercase",
                    letterSpacing: 0.6,
                  }}
                >
                  Miembros Activos
                </Text>
                {loading ? (
                  <Skeleton width={90} height={38} radius={10} />
                ) : (
                  <AnimatedNumber
                    value={members}
                    style={{
                      fontSize: 40,
                      fontWeight: "800",
                      color: "#FFFFFF",
                      fontVariant: ["tabular-nums"],
                      letterSpacing: -1,
                    }}
                  />
                )}
              </View>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.22)",
                  padding: 14,
                  borderRadius: 18,
                  borderCurve: "continuous",
                }}
              >
                <Icon name="person.2.fill" size={36} color="#FFFFFF" />
              </View>
            </LinearGradient>
          )}
        </Pressable>
      </Link>
    </Animated.View>
  );
});

const StatCard = memo(function StatCard({
  icon,
  label,
  value,
  suffix,
  prefix,
  loading,
  index,
}) {
  const { colors, spacing } = useTheme();
  const entrance = useStaggeredEntrance(index);

  return (
    <Animated.View entering={entrance} style={{ flex: 1 }}>
      <View style={[styles.statCard(colors), { padding: spacing.card }]}>
        <View
          style={{
            alignSelf: "flex-start",
            backgroundColor: colors.primaryLight,
            padding: 9,
            borderRadius: 12,
            borderCurve: "continuous",
            marginBottom: spacing.md,
          }}
        >
          <Icon name={icon} size={20} color={colors.primaryDark} />
        </View>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 12.5,
            fontWeight: "600",
            color: colors.textSecondary,
          }}
        >
          {label}
        </Text>
        {loading ? (
          <Skeleton
            width="70%"
            height={26}
            radius={8}
            style={{ marginTop: 6 }}
          />
        ) : (
          <AnimatedNumber
            value={value}
            prefix={prefix}
            suffix={suffix}
            style={{
              fontSize: 23,
              fontWeight: "800",
              color: colors.textPrimary,
              fontVariant: ["tabular-nums"],
              marginTop: 2,
            }}
          />
        )}
      </View>
    </Animated.View>
  );
});

export function HomeScreen() {
  const { colors } = useTheme();
  const { onScroll, parallaxStyle } = useScrollParallax();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [members, setMembersCount] = useState(0);
  const [asistencia, setAsistencia] = useState(0);
  const [ingresosMes, setIngresosMes] = useState(0);

  const fetchHomeData = useCallback(async () => {
    const [count, finance, attendance] = await Promise.all([
      getMembersCount(),
      getMonthlyFinance(),
      getAttendanceSummary(),
    ]);
    return { count, finance, attendance };
  }, []);

  const getCachedHomeData = useCachedQuery(
    "home:dashboard",
    fetchHomeData,
    300_000,
  );

  useFocusEffect(
    useCallback(() => {
      let activo = true;
      (async () => {
        try {
          setLoading(true);
          const { count, finance, attendance } = await getCachedHomeData();
          if (!activo) return;
          setMembersCount(count);
          setIngresosMes(Number(finance?.ingresos || 0));
          setAsistencia(attendance?.promedio || 0);
        } catch (error) {
          logger.error("Error cargando datos:", error);
        } finally {
          if (activo) setLoading(false);
        }
      })();
      return () => {
        activo = false;
      };
    }, [getCachedHomeData]),
  );

  return (
    <ScrollView
      onScroll={onScroll}
      scrollEventThrottle={16}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <Animated.View
        entering={FadeInDown.duration(350)}
        style={[
          {
            paddingHorizontal: 20,
            paddingTop: insets.top + 16,
            paddingBottom: 4,
          },
          parallaxStyle,
        ]}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 27,
            fontWeight: "800",
            color: colors.textPrimary,
            letterSpacing: -0.5,
          }}
        >
          Panel Principal
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 14,
            color: colors.textSecondary,
            marginTop: 2,
          }}
        >
          Resumen del Departamento DNI
        </Text>
      </Animated.View>

      <View style={{ padding: 20, gap: 12 }}>
        <HeroCard members={members} loading={loading} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <StatCard
            index={1}
            icon="person.2.fill"
            label="Prom. Asistencia"
            value={asistencia}
            suffix="%"
            loading={loading}
          />
          <StatCard
            index={2}
            icon="banknotes.fill"
            label="Ingresos del Mes"
            value={ingresosMes}
            prefix="S/ "
            loading={loading}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  statCard: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
  }),
});
