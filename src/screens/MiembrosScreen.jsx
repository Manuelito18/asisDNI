import { View, Text, FlatList, RefreshControl } from "react-native";
import logger from "../utils/logger";
import Animated, { FadeInDown } from "../lib/motion";
import { MemberCard } from "../components/ui/MemberCard";
import { FindMiembros } from "../components/ui/FindMiembros";
import { AnimatedNumber } from "../components/ui/AnimatedNumber";
import { SectionTitle } from "../components/ui/SectionTitle";
import { Badge } from "../components/ui/Badge";
import { Icon } from "../components/ui/Icon";
import { useState, useCallback, memo } from "react";
import { useFocusEffect } from "expo-router";
import {
  getMembers,
  searchMembers,
} from "../../services/api/subaseQuerrys/membersQueries";
import { useTheme } from "../theme/ThemeProvider";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { useStaggeredEntrance } from "../hooks/animations";
import { useCachedQuery } from "../hooks/useCachedQuery";

const MemberItem = memo(function MemberItem({ member, index }) {
  const entrance = useStaggeredEntrance(index);
  return (
    <Animated.View entering={entrance}>
      <MemberCard member={member} />
    </Animated.View>
  );
});

const ContadorChip = memo(function ContadorChip({ icon, label, value, color }) {
  const { colors, spacing } = useTheme();
  const bgKey = color === "info" ? "primaryLight" : `${color}Light`;
  const fgKey = color === "info" ? "primaryDark" : color;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.md,
        alignItems: "center",
        gap: 6,
      }}
    >
      <View
        style={{
          backgroundColor: colors[bgKey],
          padding: 7,
          borderRadius: 999,
        }}
      >
        <Icon name={icon} size={16} color={colors[fgKey]} />
      </View>
      <AnimatedNumber
        value={value}
        style={{
          fontSize: 20,
          fontWeight: "800",
          color: colors.textPrimary,
          fontVariant: ["tabular-nums"],
        }}
      />
      <Text
        maxFontSizeMultiplier={1.2}
        style={{
          fontSize: 11,
          fontWeight: "600",
          color: colors.textSecondary,
        }}
      >
        {label}
      </Text>
    </View>
  );
});

export function MiembrosScreen() {
  const { colors, spacing } = useTheme();
  const [members, setMembers] = useState([]);
  const [resumen, setResumen] = useState({
    activos: 0,
    retirados: 0,
    graduados: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const getLista = useCachedQuery("members:list", getMembers, 300_000);

  const cargarMiembros = useCallback(
    async (termino = "", force = false) => {
      try {
        setLoading(true);
        const data = termino
          ? await searchMembers(termino)
          : await getLista(force);
        setMembers(data);
        // El resumen refleja la lista completa, no los resultados de búsqueda.
        if (!termino) {
          setResumen({
            activos: data.filter(
              (m) =>
                m.enrollment_status !== "retirado" &&
                m.enrollment_status !== "graduado",
            ).length,
            retirados: data.filter((m) => m.enrollment_status === "retirado")
              .length,
            graduados: data.filter((m) => m.enrollment_status === "graduado")
              .length,
          });
        }
      } catch (err) {
        logger.error("Error cargando miembros:", err);
      } finally {
        setLoading(false);
      }
    },
    [getLista],
  );

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await cargarMiembros("", true);
    } finally {
      setRefreshing(false);
    }
  }, [cargarMiembros]);

  useFocusEffect(
    useCallback(() => {
      cargarMiembros();
    }, [cargarMiembros]),
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: spacing.screen,
        paddingTop: spacing.lg,
      }}
    >
      <Animated.View entering={FadeInDown.duration(320)}>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            fontSize: 26,
            fontWeight: "800",
            color: colors.textPrimary,
            letterSpacing: -0.5,
          }}
        >
          Miembros
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 13.5,
            fontWeight: "500",
            marginTop: 2,
          }}
        >
          Directorio del departamento DNI
        </Text>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(60)}
        style={{ marginTop: spacing.lg }}
      >
        <View style={{ flexDirection: "row", gap: 10 }}>
          <ContadorChip
            icon="checkmark.circle.fill"
            label="Activos"
            value={resumen.activos}
            color="success"
          />
          <ContadorChip
            icon="xmark.circle.fill"
            label="Retirados"
            value={resumen.retirados}
            color="error"
          />
          <ContadorChip
            icon="graduationcap.fill"
            label="Graduados"
            value={resumen.graduados}
            color="info"
          />
        </View>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(120)}
        style={{ marginTop: spacing.md }}
      >
        <FindMiembros onSearch={cargarMiembros} />
      </Animated.View>

      {loading ? (
        <View style={{ marginTop: spacing.lg }}>
          <SkeletonCard avatar lines={2} />
          <SkeletonCard avatar lines={2} />
          <SkeletonCard avatar lines={2} />
        </View>
      ) : members.length === 0 ? (
        <EmptyState
          icon="person.badge.plus"
          title="No hay miembros registrados"
          description="Los miembros aparecerán aquí cuando sean matriculados en las clases."
        />
      ) : (
        <FlatList
          data={members}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <MemberItem member={item} index={index} />
          )}
          style={{ flex: 1, marginTop: spacing.lg }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListHeaderComponent={
            <SectionTitle
              style={{ marginBottom: spacing.md }}
              right={
                <Badge
                  label={`${members.length}`}
                  variant="neutral"
                  size="sm"
                />
              }
            >
              Directorio
            </SectionTitle>
          }
        />
      )}
    </View>
  );
}
