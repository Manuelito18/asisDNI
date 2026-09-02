import { View, Text, FlatList, RefreshControl } from "react-native";
import logger from "../utils/logger";
import Animated from "../lib/motion";
import { CardClase } from "../components/ui/CardClase";
import { useState, useCallback, memo } from "react";
import { useFocusEffect } from "expo-router";
import { getClassesHoy } from "../../services/api/subaseQuerrys/classQueries";
import { obtenerFecha } from "../lib/obtenerFechas";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "../components/ui/Icon";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { useStaggeredEntrance } from "../hooks/animations";
import { useCachedQuery } from "../hooks/useCachedQuery";

const ClaseItem = memo(function ClaseItem({ clase, index }) {
  const entrance = useStaggeredEntrance(index);
  return (
    <Animated.View entering={entrance}>
      <CardClase clase={clase} yaTomo={clase.asistenciaHoy} />
    </Animated.View>
  );
});

export function ClasesScreen() {
  const { colors, spacing, isDark, elevation } = useTheme();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const getCachedClasses = useCachedQuery(
    "classes:hoy",
    getClassesHoy,
    300_000,
  );

  const loadClasses = useCallback(
    async (force = false) => {
      try {
        setLoading(true);
        const data = await getCachedClasses(force);
        setClasses(data);
      } catch (err) {
        logger.error("Error cargando clases:", err);
      } finally {
        setLoading(false);
      }
    },
    [getCachedClasses],
  );

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await loadClasses(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadClasses]);

  useFocusEffect(
    useCallback(() => {
      loadClasses();
    }, [loadClasses]),
  );

  const esDomingo = obtenerFecha().slice(0, 7) === "Domingo";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          alignItems: "center",
          paddingHorizontal: spacing.screen,
          paddingTop: spacing.lg,
          paddingBottom: spacing.lg,
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: colors.surface,
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderRadius: 18,
            borderCurve: "continuous",
            borderWidth: 1,
            borderColor: colors.border,
            boxShadow: isDark ? elevation.level1 : elevation.level2,
          }}
        >
          <Icon name="calendar" size={22} color={colors.primary} />
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 19,
              fontWeight: "700",
              color: colors.textPrimary,
            }}
          >
            {obtenerFecha()}
          </Text>
        </View>

        <Badge
          label={esDomingo ? "Abierto para edición" : "Cerrado para edición"}
          variant={esDomingo ? "success" : "error"}
          dot
          animated={esDomingo}
        />
      </View>

      {loading ? (
        <View style={{ paddingHorizontal: spacing.screen }}>
          <SkeletonCard avatar lines={1} />
          <SkeletonCard avatar lines={1} />
          <SkeletonCard avatar lines={1} />
        </View>
      ) : classes.length === 0 ? (
        <EmptyState
          icon="book.fill"
          title="No hay clases registradas"
          description="Las clases de hoy aparecerán aquí cuando sean creadas para el periodo activo."
        />
      ) : (
        <View style={{ flex: 1, paddingHorizontal: spacing.screen }}>
          <FlatList
            data={classes}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <ClaseItem clase={item} index={index} />
            )}
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            ListHeaderComponent={
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: spacing.md,
                }}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontSize: 20,
                    fontWeight: "700",
                    color: colors.textPrimary,
                  }}
                >
                  Clases Activas
                </Text>
                <Badge
                  label={`${classes.length} ${classes.length === 1 ? "Activa" : "Activas"}`}
                  variant="info"
                  size="sm"
                />
              </View>
            }
          />
        </View>
      )}
    </View>
  );
}
