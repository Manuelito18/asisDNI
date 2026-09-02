import { View, Text, FlatList, RefreshControl } from "react-native";
import logger from "../utils/logger";
import Animated from "../lib/motion";
import { MemberCard } from "../components/ui/MemberCard";
import { FindMiembros } from "../components/ui/FindMiembros";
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

export function MiembrosScreen() {
  const { colors, spacing } = useTheme();
  const [members, setMembers] = useState([]);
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
      <FindMiembros onSearch={cargarMiembros} />

      {loading ? (
        <View style={{ marginTop: spacing.lg }}>
          <SkeletonCard avatar lines={0} />
          <SkeletonCard avatar lines={0} />
          <SkeletonCard avatar lines={0} />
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
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 13,
                fontWeight: "600",
                color: colors.textTertiary,
                textTransform: "uppercase",
                letterSpacing: 0.6,
                marginBottom: spacing.md,
              }}
            >
              {members.length} {members.length === 1 ? "miembro" : "miembros"}
            </Text>
          }
        />
      )}
    </View>
  );
}
