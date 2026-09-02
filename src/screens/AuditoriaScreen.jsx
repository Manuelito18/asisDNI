// src/screens/AuditoriaScreen.jsx — REQ 5-trazabilidad (solo admin)
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import logger from "../utils/logger";
import Animated, { FadeInDown, LinearTransition } from "../lib/motion";
import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import {
  getAuditLog,
  TABLAS_AUDIT,
  OPERACIONES_AUDIT,
  camposCambiados,
} from "../../services/api/subaseQuerrys/auditQueries";
import { IconButton } from "../components/ui/Icon";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { PressableItem } from "../components/ui/PressableItem";
import { Button } from "../components/ui/Button";
import { useTheme } from "../theme/ThemeProvider";
import { triggerHaptic, HAPTIC } from "../utils/haptics";

const TABLAS_FILTRO = [{ value: null, label: "Todas" }, ...TABLAS_AUDIT];
const OPERACIONES_FILTRO = [
  { value: null, label: "Todo" },
  ...Object.entries(OPERACIONES_AUDIT).map(([value, meta]) => ({
    value,
    label: meta.label,
  })),
];

const formatearFechaHora = (fecha) => {
  if (!fecha) return "";
  const date = new Date(fecha);
  if (Number.isNaN(date.getTime())) return fecha;
  return date.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const valorCorto = (valor) => {
  if (valor == null || valor === "") return "—";
  const s = String(valor);
  if (s.length > 60) return `${s.slice(0, 60)}…`;
  return s;
};

export function AuditoriaScreen() {
  const { profile } = useAuth();
  const { colors, spacing } = useTheme();
  const esAdmin = profile?.role === "admin";

  const [eventos, setEventos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandido, setExpandido] = useState(null);
  const [filtroTabla, setFiltroTabla] = useState(null);
  const [filtroOperacion, setFiltroOperacion] = useState(null);
  const [hayMas, setHayMas] = useState(false);
  const [siguienteCursor, setSiguienteCursor] = useState(null);
  const [cargandoMas, setCargandoMas] = useState(false);

  const cargarPrimeraPagina = useCallback(
    async (tabla = filtroTabla, operacion = filtroOperacion) => {
      setLoading(true);
      try {
        const res = await getAuditLog({
          tableName: tabla,
          operation: operacion,
        });
        setEventos(res.eventos);
        setHayMas(Boolean(res.siguienteCursor));
        setSiguienteCursor(res.siguienteCursor);
      } catch (e) {
        logger.error("Error cargando auditoría:", e);
        setEventos([]);
        setHayMas(false);
        setSiguienteCursor(null);
      } finally {
        setLoading(false);
      }
    },
    [filtroTabla, filtroOperacion],
  );

  const cargarMas = useCallback(async () => {
    if (!siguienteCursor || cargandoMas) return;
    setCargandoMas(true);
    try {
      const res = await getAuditLog({
        tableName: filtroTabla,
        operation: filtroOperacion,
        cursor: siguienteCursor,
      });
      setEventos((prev) => [...prev, ...res.eventos]);
      setHayMas(Boolean(res.siguienteCursor));
      setSiguienteCursor(res.siguienteCursor);
    } catch (e) {
      logger.error("Error cargando más auditoría:", e);
    } finally {
      setCargandoMas(false);
    }
  }, [filtroTabla, filtroOperacion, siguienteCursor, cargandoMas]);

  const cambiarFiltro = (tipo, valor) => {
    const actual = tipo === "tabla" ? filtroTabla : filtroOperacion;
    if (valor === actual) return;
    triggerHaptic(HAPTIC.selection);
    cargarPrimeraPagina(
      tipo === "tabla" ? valor : filtroTabla,
      tipo === "operacion" ? valor : filtroOperacion,
    );
    if (tipo === "tabla") setFiltroTabla(valor);
    else setFiltroOperacion(valor);
  };

  // Recarga al enfocar la pantalla
  useFocusEffect(
    useCallback(() => {
      if (esAdmin) cargarPrimeraPagina();
    }, [esAdmin, cargarPrimeraPagina]),
  );

  if (!esAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <EmptyState
          icon="lock.fill"
          title="Acceso restringido"
          description="Solo el administrador puede ver el registro de auditoría."
        />
      </View>
    );
  }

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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 2,
          }}
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              fontSize: 24,
              fontWeight: "800",
              color: colors.textPrimary,
              letterSpacing: -0.4,
              flex: 1,
              marginRight: 12,
            }}
            numberOfLines={1}
          >
            Registro de auditoría
          </Text>
          <IconButton
            name="arrow.clockwise"
            onPress={cargarPrimeraPagina}
            loading={loading}
            accessibilityLabel="Recargar auditoría"
          />
        </View>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 13.5,
            marginBottom: spacing.lg,
          }}
        >
          Historial inmutable de asistencia, matrículas y movimientos. Los
          cambios se registran con responsable y fecha; nada se borra.
        </Text>

        <View style={{ marginBottom: spacing.md, gap: spacing.sm }}>
          <FilaFiltros
            opciones={TABLAS_FILTRO}
            seleccion={filtroTabla}
            onSeleccion={(v) => cambiarFiltro("tabla", v)}
            etiqueta="Tabla"
          />
          <FilaFiltros
            opciones={OPERACIONES_FILTRO}
            seleccion={filtroOperacion}
            onSeleccion={(v) => cambiarFiltro("operacion", v)}
            etiqueta="Operación"
          />
        </View>

        {loading ? (
          <SkeletonCard lines={3} />
        ) : eventos.length === 0 ? (
          <EmptyState
            icon="doc.text"
            title="Sin eventos"
            description="Aún no hay eventos registrados."
          />
        ) : (
          eventos.map((e, i) => {
            const op = OPERACIONES_AUDIT[e.operation] || {
              label: e.operation,
              color: "#6b7280",
            };
            const cambios = camposCambiados(e);
            const abierto = expandido === e.id;
            return (
              <Animated.View
                key={e.id}
                entering={FadeInDown.duration(240).delay(Math.min(i * 40, 400))}
                layout={LinearTransition.springify().damping(22)}
              >
                <PressableItem
                  onPress={() => setExpandido(abierto ? null : e.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Evento ${e.table_label}, ${op.label}`}
                  accessibilityState={{ expanded: abierto }}
                  contentStyle={[
                    styles.card(colors),
                    { marginBottom: spacing.md },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 8,
                    }}
                  >
                    <View
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      <View
                        style={{
                          backgroundColor: op.color,
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          marginRight: 8,
                        }}
                      />
                      <Text
                        maxFontSizeMultiplier={1.3}
                        style={{
                          fontWeight: "700",
                          color: colors.textPrimary,
                          fontSize: 14,
                        }}
                      >
                        {e.table_label}
                      </Text>
                    </View>
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={{
                        color: op.color,
                        fontWeight: "800",
                        fontSize: 11,
                        textTransform: "uppercase",
                        letterSpacing: 0.5,
                      }}
                    >
                      {op.label}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{ color: colors.textTertiary, fontSize: 11 }}
                    >
                      {formatearFechaHora(e.created_at)}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      numberOfLines={1}
                      style={{
                        color: colors.textSecondary,
                        fontSize: 11,
                        fontWeight: "600",
                      }}
                    >
                      {e.user_name}
                    </Text>
                  </View>

                  {abierto && (
                    <View
                      style={{
                        marginTop: 12,
                        paddingTop: 12,
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                      }}
                    >
                      {e.operation === "INSERT" && e.new_data && (
                        <DetalleObjeto data={e.new_data} />
                      )}
                      {e.operation === "DELETE" && e.old_data && (
                        <DetalleObjeto data={e.old_data} />
                      )}
                      {e.operation === "UPDATE" && (
                        <View>
                          {cambios && cambios.length > 0 ? (
                            cambios.map((c) => (
                              <View key={c.campo} style={styles.cambio(colors)}>
                                <Text
                                  maxFontSizeMultiplier={1.3}
                                  style={{
                                    color: colors.textPrimary,
                                    fontSize: 12,
                                    fontWeight: "600",
                                    marginBottom: 4,
                                  }}
                                >
                                  {c.campo}
                                </Text>
                                <View
                                  style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                  }}
                                >
                                  <Text
                                    numberOfLines={2}
                                    maxFontSizeMultiplier={1.3}
                                    style={{
                                      color: colors.error,
                                      fontSize: 12,
                                      flex: 1,
                                      textDecorationLine: "line-through",
                                    }}
                                  >
                                    {valorCorto(c.antes)}
                                  </Text>
                                  <Text
                                    style={{
                                      color: colors.success,
                                      fontSize: 12,
                                      fontWeight: "800",
                                      marginHorizontal: 6,
                                    }}
                                  >
                                    →
                                  </Text>
                                  <Text
                                    numberOfLines={2}
                                    maxFontSizeMultiplier={1.3}
                                    style={{
                                      color: colors.success,
                                      fontSize: 12,
                                      flex: 1,
                                    }}
                                  >
                                    {valorCorto(c.despues)}
                                  </Text>
                                </View>
                              </View>
                            ))
                          ) : (
                            <Text
                              style={{
                                color: colors.textTertiary,
                                fontSize: 12,
                              }}
                            >
                              Sin cambios relevantes.
                            </Text>
                          )}
                        </View>
                      )}
                    </View>
                  )}
                </PressableItem>
              </Animated.View>
            );
          })
        )}

        {hayMas && (
          <Button
            label="CARGAR MÁS"
            onPress={cargarMas}
            loading={cargandoMas}
            variant="secondary"
            fullWidth
            style={{ marginTop: spacing.sm }}
          />
        )}
      </ScrollView>
    </View>
  );
}

function FilaFiltros({ opciones, seleccion, onSeleccion, etiqueta }) {
  const { colors } = useTheme();
  return (
    <View>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          color: colors.textTertiary,
          fontSize: 11,
          fontWeight: "600",
          textTransform: "uppercase",
          letterSpacing: 0.5,
          marginBottom: 6,
        }}
      >
        {etiqueta}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {opciones.map((op) => {
          const activo = op.value === seleccion;
          return (
            <Pressable
              key={String(op.value)}
              onPress={() => onSeleccion(op.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`Filtrar por ${op.label}`}
              style={[styles.chip(colors), activo && styles.chipActiva(colors)]}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontSize: 13,
                  fontWeight: activo ? "700" : "500",
                  color: activo ? "#FFFFFF" : colors.textSecondary,
                }}
              >
                {op.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function DetalleObjeto({ data }) {
  const { colors } = useTheme();
  const campos = Object.entries(data || {}).filter(
    ([, v]) => v != null && v !== "",
  );
  return (
    <View>
      {campos.map(([campo, valor]) => (
        <View key={campo} style={styles.detalleRow(colors)}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textPrimary,
              fontSize: 12,
              fontWeight: "600",
              width: 128,
            }}
          >
            {campo}
          </Text>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: colors.textSecondary, fontSize: 12, flex: 1 }}
          >
            {valorCorto(valor)}
          </Text>
        </View>
      ))}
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
  chip: (colors) => ({
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 7,
  }),
  chipActiva: (colors) => ({
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  }),
  cambio: (colors) => ({
    marginBottom: 8,
    backgroundColor: colors.surfaceVariant,
    padding: 10,
    borderRadius: 10,
  }),
  detalleRow: (colors) => ({
    marginBottom: 6,
    backgroundColor: colors.surfaceVariant,
    padding: 10,
    borderRadius: 10,
    flexDirection: "row",
  }),
});
