import { View, Text, Switch, StyleSheet, Alert } from "react-native";
import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useToast } from "../ui/Toast";
import { Icon, IconButton } from "../ui/Icon";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { BottomSheet } from "../ui/BottomSheet";
import { EmptyState } from "../ui/EmptyState";
import { PressableItem } from "../ui/PressableItem";
import { mensajeAmigable } from "../../utils/errores";
import {
  addAyudanteAClase,
  removeAyudanteDeClase,
  actualizarPermisosStaff,
  asignarTitularAClase,
} from "../../../services/api/subaseQuerrys/classQueries";
import {
  getAsistentesDisponibles,
  getMaestrosDisponibles,
} from "../../../services/api/subaseQuerrys/usersQueries";
import { PERMISOS_CLASE } from "./ClassForm";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export function ClaseEquipoPanel({ clase, editable, onActualizada }) {
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [asistentes, setAsistentes] = useState([]);
  const [cargandoAsistentes, setCargandoAsistentes] = useState(false);
  const [guardandoPermiso, setGuardandoPermiso] = useState(null);
  const [sheetMaestroVisible, setSheetMaestroVisible] = useState(false);
  const [maestros, setMaestros] = useState([]);
  const [cargandoMaestros, setCargandoMaestros] = useState(false);

  const staff = clase.staff || [];
  const idsEnStaff = new Set(staff.map((s) => s.user_id));
  const candidatos = asistentes.filter((a) => !idsEnStaff.has(a.id));

  // El titular puede faltar (clase sin maestro) o estar inhabilitado
  // (usuario desactivado). Solo en esos casos se ofrece asignar uno.
  const titular = staff.find((s) => s.role_in_class === "titular");
  const titularInhabilitado = Boolean(
    titular && titular.profiles?.is_active === false,
  );
  const faltaTitular = !titular || titularInhabilitado;
  const candidatosMaestro = maestros.filter((m) => !idsEnStaff.has(m.id));

  const abrirSheetMaestro = async () => {
    setSheetMaestroVisible(true);
    if (maestros.length > 0) return;
    try {
      setCargandoMaestros(true);
      setMaestros(await getMaestrosDisponibles());
    } catch (error) {
      toast.error(
        mensajeAmigable(error, "No se pudieron cargar los maestros."),
      );
    } finally {
      setCargandoMaestros(false);
    }
  };

  const handleAsignarTitular = async (m) => {
    triggerHaptic(HAPTIC.light);
    try {
      await asignarTitularAClase(clase.id, m.id);
      toast.success(`${m.full_name} asignado como maestro titular.`);
      setSheetMaestroVisible(false);
      onActualizada();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo asignar el maestro."));
    }
  };

  const abrirSheet = async () => {
    setSheetVisible(true);
    if (asistentes.length > 0) return;
    try {
      setCargandoAsistentes(true);
      setAsistentes(await getAsistentesDisponibles());
    } catch (error) {
      toast.error(
        mensajeAmigable(error, "No se pudieron cargar los asistentes."),
      );
    } finally {
      setCargandoAsistentes(false);
    }
  };

  const handleAniadir = async (a) => {
    triggerHaptic(HAPTIC.light);
    try {
      await addAyudanteAClase(clase.id, a.id);
      toast.success(`${a.full_name} añadido como ayudante.`);
      setSheetVisible(false);
      onActualizada();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo añadir el ayudante."));
    }
  };

  const confirmarQuitar = (s) => {
    triggerHaptic(HAPTIC.warning);
    Alert.alert(
      "Quitar ayudante",
      `¿Quitar a ${s.profiles?.full_name || "este ayudante"} de la clase? Perderá el acceso a esta sección.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Quitar",
          style: "destructive",
          onPress: async () => {
            try {
              await removeAyudanteDeClase(clase.id, s.user_id);
              toast.success("Ayudante quitado de la clase.");
              onActualizada();
            } catch (error) {
              toast.error(
                mensajeAmigable(error, "No se pudo quitar el ayudante."),
              );
            }
          },
        },
      ],
    );
  };

  const cambiarPermiso = async (userId, permiso, valor) => {
    setGuardandoPermiso(`${userId}-${permiso}`);
    try {
      await actualizarPermisosStaff(clase.id, userId, { [permiso]: valor });
      onActualizada();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo actualizar el permiso."));
    } finally {
      setGuardandoPermiso(null);
    }
  };

  return (
    <View>
      {editable && faltaTitular && (
        <Button
          label={
            titularInhabilitado
              ? "REASIGNAR MAESTRO TITULAR"
              : "ASIGNAR MAESTRO TITULAR"
          }
          leftIcon="graduationcap.fill"
          variant="primary"
          size="sm"
          fullWidth
          onPress={abrirSheetMaestro}
          style={{ marginBottom: spacing.md }}
        />
      )}

      {editable && (
        <Button
          label="AÑADIR AYUDANTE"
          leftIcon="person.badge.plus"
          variant="secondary"
          size="sm"
          fullWidth
          onPress={abrirSheet}
          style={{ marginBottom: spacing.md }}
        />
      )}

      <View style={styles.card(colors)}>
        {staff.length === 0 ? (
          <EmptyState
            icon="person.2.fill"
            title="Sin personal asignado"
            description="Aún no hay maestro ni ayudantes en esta clase."
            style={{ paddingVertical: 12 }}
          />
        ) : (
          staff.map((s, idx) => (
            <View
              key={s.user_id}
              style={[
                styles.staffRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
              ]}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  numberOfLines={1}
                  style={{
                    fontWeight: "700",
                    color: colors.textPrimary,
                    flex: 1,
                    fontSize: 15,
                  }}
                >
                  {s.profiles?.full_name || "Personal"}
                </Text>
                <Badge
                  label={s.role_in_class === "titular" ? "Titular" : "Ayudante"}
                  variant={s.role_in_class === "titular" ? "info" : "neutral"}
                  size="sm"
                />
                {s.role_in_class === "titular" &&
                  s.profiles?.is_active === false && (
                    <Badge
                      label="Inhabilitado"
                      variant="error"
                      size="sm"
                      style={{ marginLeft: 6 }}
                    />
                  )}
                {editable && s.role_in_class === "asistente" && (
                  <IconButton
                    name="xmark.circle.fill"
                    size={17}
                    color={colors.error}
                    accessibilityLabel={`Quitar a ${s.profiles?.full_name || "ayudante"}`}
                    onPress={() => confirmarQuitar(s)}
                  />
                )}
              </View>

              {s.role_in_class === "asistente" && (
                <View style={{ marginTop: 8 }}>
                  {PERMISOS_CLASE.map((p) => (
                    <View key={p.key} style={styles.permisoRow}>
                      <Text
                        maxFontSizeMultiplier={1.3}
                        style={{
                          color: colors.textSecondary,
                          fontSize: 13.5,
                          flex: 1,
                          marginRight: 12,
                        }}
                      >
                        {p.label}
                      </Text>
                      {editable ? (
                        <Switch
                          value={Boolean(s[p.key])}
                          disabled={
                            guardandoPermiso === `${s.user_id}-${p.key}`
                          }
                          onValueChange={(v) => {
                            triggerHaptic(HAPTIC.selection);
                            cambiarPermiso(s.user_id, p.key, v);
                          }}
                          trackColor={{
                            false: colors.borderStrong,
                            true: colors.primary,
                          }}
                          thumbColor="#FFFFFF"
                        />
                      ) : (
                        <Text
                          style={{
                            color: colors.textTertiary,
                            fontSize: 13.5,
                          }}
                        >
                          {s[p.key] ? "Sí" : "No"}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))
        )}
      </View>

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Añadir ayudante"
        heightFraction={0.55}
      >
        {cargandoAsistentes ? (
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: colors.textSecondary, textAlign: "center" }}
          >
            Cargando asistentes...
          </Text>
        ) : candidatos.length === 0 ? (
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              textAlign: "center",
              paddingVertical: 20,
            }}
          >
            No hay asistentes disponibles. Todos los asistentes activos ya
            forman parte de la clase.
          </Text>
        ) : (
          candidatos.map((a) => (
            <PressableItem
              key={a.id}
              onPress={() => handleAniadir(a)}
              contentStyle={styles.candidatoRow(colors)}
              accessibilityLabel={`Añadir a ${a.full_name} como ayudante`}
            >
              <View style={styles.candidatoIcon(colors)}>
                <Icon name="person.fill" size={16} color={colors.primaryDark} />
              </View>
              <Text
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontWeight: "600",
                  fontSize: 14.5,
                  color: colors.textPrimary,
                }}
              >
                {a.full_name}
              </Text>
              <Icon name="plus.circle.fill" size={19} color={colors.primary} />
            </PressableItem>
          ))
        )}
      </BottomSheet>

      <BottomSheet
        visible={sheetMaestroVisible}
        onClose={() => setSheetMaestroVisible(false)}
        title={
          titularInhabilitado
            ? "Reasignar maestro titular"
            : "Asignar maestro titular"
        }
        heightFraction={0.55}
      >
        {cargandoMaestros ? (
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: colors.textSecondary, textAlign: "center" }}
          >
            Cargando maestros...
          </Text>
        ) : candidatosMaestro.length === 0 ? (
          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: colors.textSecondary,
              textAlign: "center",
              paddingVertical: 20,
            }}
          >
            No hay maestros activos disponibles. Créalos desde Nuevo Usuario.
          </Text>
        ) : (
          candidatosMaestro.map((m) => (
            <PressableItem
              key={m.id}
              onPress={() => handleAsignarTitular(m)}
              contentStyle={styles.candidatoRow(colors)}
              accessibilityLabel={`Asignar a ${m.full_name} como maestro titular`}
            >
              <View style={styles.candidatoIcon(colors)}>
                <Icon
                  name="graduationcap.fill"
                  size={16}
                  color={colors.primaryDark}
                />
              </View>
              <Text
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontWeight: "600",
                  fontSize: 14.5,
                  color: colors.textPrimary,
                }}
              >
                {m.full_name}
              </Text>
              <Icon
                name="checkmark.circle.fill"
                size={19}
                color={colors.primary}
              />
            </PressableItem>
          ))
        )}
      </BottomSheet>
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
  staffRow: { paddingVertical: 12 },
  permisoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  candidatoRow: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: colors.background,
    marginBottom: 8,
  }),
  candidatoIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    padding: 8,
    borderRadius: 999,
  }),
});
