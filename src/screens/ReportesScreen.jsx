import { View, Text, FlatList, RefreshControl, StyleSheet } from "react-native";
import logger from "../utils/logger";
import Animated, { FadeInDown } from "../lib/motion";
import { useEffect, useState, useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { PickerModal } from "../components/ui/PickerModal";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { PressableItem } from "../components/ui/PressableItem";
import { Icon } from "../components/ui/Icon";
import { useToast } from "../components/ui/Toast";
import {
  getSessionSummaries,
  getClassesByPeriod,
  getMemberAttendance,
  getStaffAttendance,
  getOfrendasPorClase,
} from "../../services/api/subaseQuerrys/reportQueries";
import { getMembers } from "../../services/api/subaseQuerrys/membersQueries";
import { getPeriods } from "../../services/api/subaseQuerrys/periodQueries";
import { exportCsv } from "../../services/exportCsv";
import { useTheme } from "../theme/ThemeProvider";
import { formatearFecha } from "../utils/fechas";
import { cachedFetch } from "../data/queryCache";
import { formatearMonto } from "../utils/format";

const MODULOS = [
  { label: "Asistencia", value: "asistencia" },
  { label: "Alumno", value: "alumno" },
  { label: "Staff", value: "staff" },
  { label: "Ofrendas", value: "ofrendas" },
];

const STATUS_LABEL = {
  presente: "Presente",
  ausente: "Ausente",
  tardanza: "Tardanza",
  justificado: "Justificado",
};

const COLUMNAS = {
  asistencia: [
    { key: "session_date", label: "Fecha" },
    { key: "class_name", label: "Clase" },
    { key: "topic", label: "Tema" },
    { key: "matriculados", label: "Matriculados" },
    { key: "presentes", label: "Presentes" },
    { key: "tardanzas", label: "Tardanzas" },
    { key: "ausentes", label: "Ausentes" },
    { key: "ofrenda", label: "Ofrenda validada (S/)" },
  ],
  alumno: [
    { key: "class_name", label: "Clase" },
    { key: "session_date", label: "Fecha" },
    { key: "status", label: "Estado" },
  ],
  staff: [
    { key: "nombre", label: "Miembro" },
    { key: "sesiones", label: "Sesiones" },
    { key: "presente", label: "Presente" },
    { key: "tardanza", label: "Tardanzas" },
    { key: "ausente", label: "Ausentes" },
    { key: "justificado", label: "Justificados" },
  ],
  ofrendas: [
    { key: "class_name", label: "Clase" },
    { key: "sesiones", label: "Sesiones" },
    { key: "sinReporte", label: "Sin reporte" },
    { key: "totalValidado", label: "Total validado (S/)" },
  ],
};

export function ReportesScreen() {
  const toast = useToast();
  const router = useRouter();
  const { colors, spacing, typography } = useTheme();
  const [modulo, setModulo] = useState("asistencia");
  const [periods, setPeriods] = useState([]);
  const [periodId, setPeriodId] = useState(null);
  const [clases, setClases] = useState([]);
  const [claseId, setClaseId] = useState(null);
  const [alumnos, setAlumnos] = useState([]);
  const [alumnoId, setAlumnoId] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    getPeriods()
      .then((p) => {
        setPeriods(p);
        setPeriodId((prev) => prev || p[0]?.id || null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!periodId) return;
    getClassesByPeriod(periodId)
      .then((c) => {
        setClases(c);
        setClaseId((prev) => prev || c[0]?.id || null);
      })
      .catch(() => setClases([]));
  }, [periodId]);

  useEffect(() => {
    getMembers()
      .then((m) => {
        setAlumnos(m);
        setAlumnoId((prev) => prev || m[0]?.id || null);
      })
      .catch(() => setAlumnos([]));
  }, []);

  const cargar = useCallback(
    async (force = false) => {
      setLoading(true);
      setError(null);
      try {
        let key = "";
        let fn = null;
        if (modulo === "asistencia" && claseId && periodId) {
          key = `reportes:asistencia:${periodId}:${claseId}`;
          fn = () =>
            getSessionSummaries(periodId).then((r) =>
              r.filter((x) => x.class_id === claseId),
            );
        } else if (modulo === "alumno" && alumnoId) {
          key = `reportes:alumno:${alumnoId}`;
          fn = () => getMemberAttendance(alumnoId);
        } else if (modulo === "staff" && periodId) {
          key = `reportes:staff:${periodId}`;
          fn = () => getStaffAttendance(periodId);
        } else if (modulo === "ofrendas" && periodId) {
          key = `reportes:ofrendas:${periodId}`;
          fn = () => getOfrendasPorClase(periodId);
        }
        if (!key || !fn) {
          setData([]);
          return;
        }
        setData(await cachedFetch(key, fn, { force }));
      } catch (e) {
        logger.error("Error cargando reporte:", e);
        setError(true);
        setData([]);
      } finally {
        setLoading(false);
      }
    },
    [modulo, periodId, claseId, alumnoId],
  );

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await cargar(true);
    } finally {
      setRefreshing(false);
    }
  }, [cargar]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const exportar = async () => {
    if (!data || data.length === 0) {
      toast.warning("No hay datos que exportar.");
      return;
    }
    try {
      const filas =
        modulo === "alumno"
          ? data.map((a) => ({
              ...a,
              status: STATUS_LABEL[a.status] || a.status,
            }))
          : data;
      const periodo = periods.find((p) => p.id === periodId)?.name || "periodo";
      await exportCsv(
        `reporte-${modulo}-${periodo.replace(/[^a-zA-Z0-9-_]/g, "_")}`,
        filas,
        COLUMNAS[modulo],
      );
      toast.success("Reporte exportado correctamente.");
    } catch (e) {
      logger.error("Error exportando CSV:", e);
      toast.error("No se pudo exportar el CSV.");
    }
  };

  const Fila = ({ label, value, color }) => (
    <View style={styles.fila}>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{ color: colors.textSecondary, fontSize: 13 }}
      >
        {label}
      </Text>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          fontWeight: "700",
          fontSize: 13,
          fontVariant: ["tabular-nums"],
          color: color || colors.textPrimary,
        }}
      >
        {value}
      </Text>
    </View>
  );

  const statusColor = (status) =>
    ({
      presente: colors.success,
      ausente: colors.error,
      tardanza: colors.warning,
      justificado: "#2563EB",
    })[status] || colors.textPrimary;

  const renderContenido = () => {
    if (loading) {
      return <SkeletonCard lines={4} />;
    }

    if (error) {
      return (
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 18,
            borderCurve: "continuous",
            borderWidth: 1,
            borderColor: colors.error,
            padding: 20,
            alignItems: "center",
          }}
        >
          <Icon
            name="exclamationmark.triangle.fill"
            size={28}
            color={colors.error}
          />
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontWeight: "700",
              fontSize: 15,
              color: colors.textPrimary,
              marginTop: 10,
            }}
          >
            Error al cargar el reporte
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              fontSize: 13,
              textAlign: "center",
              marginTop: 4,
            }}
          >
            Verifica tu conexión e inténtalo de nuevo.
          </Text>
          <Button
            label="REINTENTAR"
            onPress={() => {
              setError(null);
              setLoading(true);
            }}
            variant="secondary"
            size="sm"
            style={{ marginTop: 14 }}
          />
        </View>
      );
    }

    if (!data || data.length === 0) {
      return (
        <EmptyState
          icon="chart.bar.fill"
          title="Sin datos"
          description="No hay información para este reporte con los filtros seleccionados."
        />
      );
    }

    if (modulo === "asistencia") {
      return (
        <View>
          {data.map((s, i) => (
            <Animated.View
              key={`${s.session_id}-${s.class_id}-${i}`}
              entering={FadeInDown.duration(240).delay(i * 50)}
            >
              <PressableItem
                onPress={() =>
                  router.push({
                    pathname: "/sesion",
                    params: { claseId: s.class_id, fecha: s.session_date },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`Ver detalle de la sesión del ${formatearFecha(s.session_date)}`}
              >
                <View style={[styles.card(colors), styles.cardPresable]}>
                  <View style={styles.rowBetween}>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        fontWeight: "700",
                        fontSize: 15,
                        color: colors.textPrimary,
                        marginBottom: 6,
                        flex: 1,
                        marginRight: 8,
                      }}
                    >
                      {formatearFecha(s.session_date)}
                      {s.topic ? ` · ${s.topic}` : ""}
                    </Text>
                    <Icon
                      name="chevron.right"
                      size={15}
                      color={colors.primary}
                    />
                  </View>
                  <Fila label="Matriculados" value={s.matriculados} />
                  <Fila
                    label="Presentes"
                    value={s.presentes}
                    color={colors.success}
                  />
                  <Fila
                    label="Tardanzas"
                    value={s.tardanzas}
                    color={colors.warning}
                  />
                  <Fila
                    label="Ausentes"
                    value={s.ausentes}
                    color={colors.error}
                  />
                  <Fila
                    label="Ofrenda validada"
                    value={formatearMonto(s.ofrenda)}
                  />
                </View>
              </PressableItem>
            </Animated.View>
          ))}
        </View>
      );
    }

    if (modulo === "alumno") {
      const totales = {
        presente: data.filter((a) => a.status === "presente").length,
        tardanza: data.filter((a) => a.status === "tardanza").length,
        ausente: data.filter((a) => a.status === "ausente").length,
        justificado: data.filter((a) => a.status === "justificado").length,
      };
      return (
        <View>
          <View style={[styles.card(colors), { marginBottom: spacing.md }]}>
            <Fila label="Sesiones registradas" value={data.length} />
            <Fila
              label="Presentes"
              value={totales.presente}
              color={colors.success}
            />
            <Fila
              label="Tardanzas"
              value={totales.tardanza}
              color={colors.warning}
            />
            <Fila
              label="Ausentes"
              value={totales.ausente}
              color={colors.error}
            />
            <Fila
              label="Justificados"
              value={totales.justificado}
              color="#2563EB"
            />
          </View>
          {data.map((a, i) => (
            <Animated.View
              key={`${a.class_name || "x"}-${a.session_date || "x"}-${i}`}
              entering={FadeInDown.duration(220).delay(Math.min(i * 40, 400))}
              style={[
                styles.card(colors),
                styles.rowBetween,
                { marginBottom: spacing.sm + 2, paddingVertical: 12 },
              ]}
            >
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  numberOfLines={1}
                  style={{
                    fontWeight: "600",
                    fontSize: 14,
                    color: colors.textPrimary,
                  }}
                >
                  {a.class_name}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ color: colors.textTertiary, fontSize: 11.5 }}
                >
                  {formatearFecha(a.session_date)}
                </Text>
              </View>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontWeight: "700",
                  fontSize: 13,
                  color: statusColor(a.status),
                }}
              >
                {STATUS_LABEL[a.status] || a.status}
              </Text>
            </Animated.View>
          ))}
        </View>
      );
    }

    if (modulo === "staff") {
      return (
        <View>
          {data.map((m, i) => (
            <Animated.View
              key={`${m.nombre}-${i}`}
              entering={FadeInDown.duration(240).delay(i * 50)}
              style={[styles.card(colors), { marginBottom: spacing.md }]}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontWeight: "700",
                  fontSize: 15,
                  color: colors.textPrimary,
                  marginBottom: 6,
                }}
              >
                {m.nombre}
              </Text>
              <Fila label="Sesiones" value={m.sesiones} />
              <Fila
                label="Presente"
                value={m.presente}
                color={colors.success}
              />
              <Fila
                label="Tardanzas"
                value={m.tardanza}
                color={colors.warning}
              />
              <Fila label="Ausente" value={m.ausente} color={colors.error} />
              <Fila label="Justificado" value={m.justificado} color="#2563EB" />
            </Animated.View>
          ))}
        </View>
      );
    }

    return (
      <View>
        {data.map((c, i) => (
          <Animated.View
            key={`${c.class_name}-${i}`}
            entering={FadeInDown.duration(240).delay(i * 50)}
            style={[styles.card(colors), { marginBottom: spacing.md }]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontWeight: "700",
                fontSize: 15,
                color: colors.textPrimary,
                marginBottom: 6,
              }}
            >
              {c.class_name}
            </Text>
            <Fila label="Sesiones en el periodo" value={c.sesiones} />
            <Fila
              label="Total validado"
              value={formatearMonto(c.totalValidado)}
              color={colors.success}
            />
            <Fila
              label="Sesiones sin reporte"
              value={c.sinReporte}
              color={c.sinReporte > 0 ? colors.warning : colors.textPrimary}
            />
          </Animated.View>
        ))}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing.screen,
          paddingTop: spacing.lg,
          paddingBottom: 40,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 26,
                fontWeight: "800",
                color: colors.textPrimary,
                letterSpacing: -0.4,
              }}
            >
              Reportes
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                ...typography.body,
                color: colors.textSecondary,
                marginTop: 2,
              }}
            >
              Elige el periodo y el módulo; cada rol ve solo sus datos.
            </Text>

            <View style={{ marginTop: spacing.lg, marginBottom: spacing.xl }}>
              <SegmentedControl
                options={MODULOS}
                value={modulo}
                onChange={setModulo}
              />
            </View>

            <PickerModal
              label="Periodo"
              data={periods}
              selectedId={periodId}
              onSelect={(id) => {
                setPeriodId(id);
                setClaseId(null);
              }}
              placeholder="Selecciona un periodo"
            />

            {modulo === "asistencia" && (
              <PickerModal
                label="Clase"
                data={clases}
                selectedId={claseId}
                onSelect={setClaseId}
                placeholder="Selecciona una clase"
              />
            )}

            {modulo === "alumno" && (
              <PickerModal
                label="Alumno"
                data={alumnos}
                selectedId={alumnoId}
                onSelect={setAlumnoId}
                placeholder="Selecciona un alumno"
              />
            )}

            <View style={{ marginTop: spacing.xl }}>
              {data && data.length > 0 && !loading && (
                <View
                  style={{ alignItems: "flex-end", marginBottom: spacing.md }}
                >
                  <Button
                    label="EXPORTAR CSV"
                    onPress={exportar}
                    leftIcon="square.and.arrow.down"
                    variant="secondary"
                    size="sm"
                  />
                </View>
              )}
              {renderContenido()}
            </View>
          </>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  }),
  cardPresable: {
    marginBottom: 12,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fila: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
  },
});
