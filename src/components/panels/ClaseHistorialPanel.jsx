import { View, Text, StyleSheet } from "react-native";
import logger from "../../utils/logger";
import Animated, { FadeInDown } from "../../lib/motion";
import { useState } from "react";
import {
  enviarSesion,
  reabrirSesion,
} from "../../../services/api/subaseQuerrys/classQueries";
import { mensajeAmigable } from "../../utils/errores";
import { useTheme } from "../../theme/ThemeProvider";
import { useToast } from "../ui/Toast";
import { Icon, IconButton } from "../ui/Icon";
import { Badge } from "../ui/Badge";
import { EmptyState } from "../ui/EmptyState";

function formatearFecha(fechaISO) {
  if (!fechaISO) return "";
  const date = new Date(`${fechaISO}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fechaISO;
  const texto = date.toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatearMonto(monto) {
  return `S/ ${Number(monto || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

// REQ 3.3: badge del estado de la ofrenda (doble control).
function EstadoOfrenda({ estado }) {
  const variantMap = {
    validada: { texto: "Validada", variant: "success" },
    pendiente: { texto: "Pendiente de validar", variant: "warning" },
    rechazada: { texto: "Rechazada", variant: "error" },
  };
  const item = variantMap[estado];
  if (!item) {
    return <Text style={{ fontSize: 10, fontWeight: "700" }}>Sin ofrenda</Text>;
  }
  return <Badge label={item.texto} variant={item.variant} size="sm" />;
}

export function ClaseHistorialPanel({ sessions, setSessions, isAdmin }) {
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const [toggling, setToggling] = useState(null);

  const alternarBloqueo = async (session) => {
    if (!isAdmin) return;
    try {
      setToggling(session.session_id);
      if (session.is_locked) {
        await reabrirSesion(session.session_id);
        toast.success("Sesión reabierta.");
      } else {
        await enviarSesion(session.session_id);
        toast.success("Sesión bloqueada.");
      }
      setSessions((prev) =>
        prev.map((s) =>
          s.session_id === session.session_id
            ? { ...s, is_locked: !session.is_locked }
            : s,
        ),
      );
    } catch (error) {
      logger.error("Error al alternar bloqueo:", error);
      toast.error(mensajeAmigable(error, "No se pudo actualizar el bloqueo."));
    } finally {
      setToggling(null);
    }
  };

  if (sessions.length === 0) {
    return (
      <EmptyState
        icon="calendar"
        title="Sin sesiones"
        description="Aún no hay sesiones registradas para esta clase."
        style={{ paddingVertical: spacing.xl }}
      />
    );
  }

  return (
    <View>
      {sessions.map((s, i) => (
        <Animated.View
          key={s.session_id}
          entering={FadeInDown.duration(240).delay(Math.min(i * 50, 400))}
          style={[styles.card(colors), { marginBottom: spacing.md }]}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 8,
            }}
          >
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontWeight: "700",
                  color: colors.textPrimary,
                  fontSize: 14.5,
                }}
              >
                {formatearFecha(s.session_date)}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  color: colors.textSecondary,
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                {s.topic || "Sin tema"}
              </Text>
            </View>
            {isAdmin && (
              <IconButton
                name={s.is_locked ? "lock.fill" : "lock.open.fill"}
                onPress={() => alternarBloqueo(s)}
                loading={toggling === s.session_id}
                size={17}
                accessibilityLabel={
                  s.is_locked ? "Reabrir sesión" : "Bloquear sesión"
                }
              />
            )}
          </View>

          <View style={styles.statsRow(colors)}>
            {[
              { label: "Presentes", value: s.presentes, color: colors.success },
              {
                label: "Tardanzas",
                value: s.tardanzas,
                color: colors.warning,
              },
              { label: "Ausentes", value: s.ausentes, color: colors.error },
            ].map((st, idx) => (
              <View
                key={st.label}
                style={[
                  styles.statCell,
                  idx === 1 && {
                    borderLeftWidth: 1,
                    borderRightWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{
                    color: st.color,
                    fontWeight: "800",
                    fontSize: 18,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {st.value}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{
                    color: colors.textTertiary,
                    fontSize: 9.5,
                    textTransform: "uppercase",
                    letterSpacing: 0.5,
                  }}
                >
                  {st.label}
                </Text>
              </View>
            ))}
          </View>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 12,
            }}
          >
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  color: colors.textSecondary,
                  fontSize: 12,
                  fontWeight: "500",
                  marginBottom: 4,
                }}
              >
                Ofrenda de la sesión
              </Text>
              <EstadoOfrenda estado={s.offering_status} />
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontWeight: "800",
                color: colors.textPrimary,
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatearMonto(s.ofrenda)}
            </Text>
          </View>
        </Animated.View>
      ))}

      {isAdmin && (
        <View style={[styles.card(colors), styles.nota(colors)]}>
          <View style={styles.notaIcon(colors)}>
            <Icon
              name="info.circle.fill"
              size={17}
              color={colors.primaryDark}
            />
          </View>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: colors.textSecondary, fontSize: 12, flex: 1 }}
          >
            Toca el candado para bloquear o desbloquear una sesión. Solo el
            administrador puede editar una sesión bloqueada.
          </Text>
        </View>
      )}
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
  statsRow: (colors) => ({
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    marginTop: 4,
  }),
  statCell: { alignItems: "center", flex: 1 },
  nota: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
  }),
  notaIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    padding: 8,
    borderRadius: 10,
    marginRight: 12,
  }),
});
