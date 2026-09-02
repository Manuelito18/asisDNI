import { View, Text, ScrollView, StyleSheet } from "react-native";
import logger from "../utils/logger";
import { useState, useCallback, useMemo } from "react";
import { useLocalSearchParams, useFocusEffect } from "expo-router";
import {
  getClassById,
  getClassSessions,
} from "../../services/api/subaseQuerrys/classQueries";
import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../theme/ThemeProvider";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { Icon } from "../components/ui/Icon";
import { ClaseDetallesPanel } from "../components/panels/ClaseDetallesPanel";
import { ClaseEquipoPanel } from "../components/panels/ClaseEquipoPanel";
import { ClaseAlumnosPanel } from "../components/panels/ClaseAlumnosPanel";
import { ClaseHistorialPanel } from "../components/panels/ClaseHistorialPanel";

const TABS = [
  { label: "Detalles", value: "detalles" },
  { label: "Equipo", value: "equipo" },
  { label: "Alumnos", value: "alumnos" },
  { label: "Historial", value: "historial" },
];

export function ClaseAdminScreen() {
  const { id } = useLocalSearchParams();
  const { profile } = useAuth();
  const { colors, spacing } = useTheme();

  const esGestionAcademica = ["admin", "pastor"].includes(profile?.role);
  const isAdmin = profile?.role === "admin";

  const [clase, setClase] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("detalles");

  // Recarga al enfocar (después de registrar asistencia, bloqueos, etc.)
  useFocusEffect(
    useCallback(() => {
      async function loadData() {
        try {
          setLoading(true);
          const [claseData, sessionesData] = await Promise.all([
            getClassById(id),
            getClassSessions(id),
          ]);
          setClase(claseData);
          setSessions(sessionesData);
        } catch (error) {
          logger.error("Error cargando detalle de clase:", error);
        } finally {
          setLoading(false);
        }
      }
      loadData();
    }, [id]),
  );

  const refrescarClase = useCallback(async () => {
    try {
      setClase(await getClassById(id));
    } catch (error) {
      logger.error("Error refrescando la clase:", error);
    }
  }, [id]);

  // REQ 1.2: los permisos del ayudante son atributos de su asignación.
  const misPermisos = useMemo(() => {
    if (!clase || !profile?.id) return null;
    if (esGestionAcademica) return { puede_gestionar_matriculas: true };
    const yo = (clase.staff || []).find((s) => s.user_id === profile.id);
    if (!yo) return null;
    return {
      role_in_class: yo.role_in_class,
      puede_gestionar_matriculas:
        yo.role_in_class === "titular" ||
        Boolean(yo.puede_gestionar_matriculas),
    };
  }, [clase, profile?.id, esGestionAcademica]);

  const puedeEditarDetalles = esGestionAcademica;
  const puedeGestionarStaff = esGestionAcademica;
  const puedeGestionarMatriculas = Boolean(
    misPermisos?.puede_gestionar_matriculas,
  );

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.screen,
        }}
      >
        <SkeletonCard lines={3} />
        <SkeletonCard lines={2} />
      </View>
    );
  }

  if (!clase) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <EmptyState
          icon="magnifyingglass"
          title="No se encontró la clase"
          description="Es posible que la clase haya sido eliminada."
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      {/* Cabecera de la clase */}
      <View style={styles.header}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={styles.headerIcon}>
            <Icon name="person.2.fill" size={24} color="#FFFFFF" />
          </View>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: "#e0f2f7", fontWeight: "600", fontSize: 13.5 }}
          >
            {clase.alumnosCount} Alumnos activos
          </Text>
        </View>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: "#FFFFFF",
            fontSize: 25,
            fontWeight: "800",
            marginTop: 12,
            letterSpacing: -0.4,
          }}
        >
          {clase.name}
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: "rgba(255,255,255,0.85)",
            fontSize: 13.5,
            marginTop: 4,
          }}
        >
          {clase.main_teacher_name}
        </Text>
        {clase.description ? (
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: "rgba(255,255,255,0.75)",
              fontSize: 12,
              marginTop: 8,
            }}
          >
            {clase.description}
          </Text>
        ) : null}
      </View>

      {/* Pestañas */}
      <View
        style={{ paddingHorizontal: spacing.screen, paddingTop: spacing.lg }}
      >
        <SegmentedControl options={TABS} value={tab} onChange={setTab} />
      </View>

      <View
        style={{
          paddingHorizontal: spacing.screen,
          paddingTop: spacing.lg,
        }}
      >
        {tab === "detalles" && (
          <ClaseDetallesPanel
            clase={clase}
            editable={puedeEditarDetalles}
            onActualizada={(datos) =>
              setClase((prev) => ({ ...prev, ...datos }))
            }
          />
        )}

        {tab === "equipo" && (
          <ClaseEquipoPanel
            clase={clase}
            editable={puedeGestionarStaff}
            onActualizada={refrescarClase}
          />
        )}

        {tab === "alumnos" && (
          <ClaseAlumnosPanel
            clase={clase}
            puedeGestionar={puedeGestionarMatriculas}
          />
        )}

        {tab === "historial" && (
          <ClaseHistorialPanel
            sessions={sessions}
            setSessions={setSessions}
            isAdmin={isAdmin}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: "#1690BC",
    paddingHorizontal: 24,
    paddingVertical: 26,
  },
  headerIcon: {
    backgroundColor: "rgba(255,255,255,0.22)",
    padding: 12,
    borderRadius: 16,
  },
});
