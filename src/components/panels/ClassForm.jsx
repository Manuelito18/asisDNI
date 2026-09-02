import { View, Text, Switch, StyleSheet } from "react-native";
import Animated, { FadeInDown } from "../../lib/motion";
import { useState } from "react";
import { useClassForm } from "../../hooks/useClassForm";
import { useTheme } from "../../theme/ThemeProvider";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { PressableItem } from "../ui/PressableItem";
import { PickerModal } from "../ui/PickerModal";
import { useToast } from "../ui/Toast";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export const PERMISOS_CLASE = [
  {
    key: "puede_registrar",
    label: "Toma asistencia",
    descripcion: "Registra y envía la asistencia de la clase",
  },
  {
    key: "puede_gestionar_matriculas",
    label: "Gestiona matrículas",
    descripcion: "Matricula y retira alumnos",
  },
  {
    key: "puede_gestionar_dinero",
    label: "Reporta ofrenda",
    descripcion: "Ingresa el monto de la ofrenda recolectada",
  },
];

export function ClassForm({
  mode = "create",
  claseInicial = null,
  onSubmit,
  submitLabel = "GUARDAR",
}) {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const form = useClassForm({ mode, claseInicial });
  const [guardando, setGuardando] = useState(false);

  const manejarSubmit = async () => {
    triggerHaptic(HAPTIC.light);
    const errorValidacion = form.validar();
    if (errorValidacion) {
      toast.warning(errorValidacion);
      return;
    }
    setGuardando(true);
    try {
      await onSubmit(form.obtenerDatos());
    } finally {
      setGuardando(false);
    }
  };

  return (
    <View>
      <Input
        label="Nombre de la Clase"
        leftIcon="book.fill"
        value={form.nombre}
        onChangeText={form.setNombre}
        placeholder="Ingrese el nombre a la clase"
      />

      <Input
        label="Descripción"
        value={form.descripcion}
        onChangeText={form.setDescripcion}
        placeholder="Breve descripción de la clase, objetivos, edad aproximada..."
        multiline
      />

      <Text style={styles.sectionLabel(colors)}>Rango de edad sugerido</Text>
      <Text style={styles.hint(colors)}>
        Opcional. El alumno debe tener esa edad para matricularse; fuera del
        rango se requiere excepción.
      </Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Input
            label="Edad mínima"
            keyboardType="number-pad"
            placeholder="Ej. 6"
            value={form.edadMin}
            onChangeText={form.setEdadMin}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label="Edad máxima"
            keyboardType="number-pad"
            placeholder="Ej. 12"
            value={form.edadMax}
            onChangeText={form.setEdadMax}
          />
        </View>
      </View>

      {form.esCreacion && (
        <>
          <PickerModal
            label="Maestro Encargado"
            data={form.maestros}
            selectedId={form.titularId}
            onSelect={form.setTitularId}
            placeholder="Selecciona un maestro(a)"
          />

          <Text
            style={[styles.sectionLabel(colors), { marginTop: spacing.lg }]}
          >
            Ayudantes
          </Text>
          <Text style={[styles.hint(colors), { marginBottom: 10 }]}>
            Selecciona uno o más asistentes y configura sus permisos. El
            asistente solo puede lo que se le asigne explícitamente.
          </Text>

          {form.asistentesDisponibles.length === 0 ? (
            <Text style={{ color: colors.textTertiary, fontSize: 13.5 }}>
              No hay asistentes activos. Créalos desde Nuevo Usuario.
            </Text>
          ) : (
            <View style={styles.chipWrap}>
              {form.asistentesDisponibles.map((a) => {
                const activo = form.ayudantes.some((x) => x.user_id === a.id);
                return (
                  <PressableItem
                    key={a.id}
                    onPress={() => form.alternarAyudante(a)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: activo }}
                    contentStyle={styles.chip(colors, activo)}
                  >
                    {activo && (
                      <Icon name="checkmark" size={15} color="#FFFFFF" />
                    )}
                    <Text
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                      style={{
                        fontSize: 13.5,
                        fontWeight: "600",
                        color: activo ? "#FFFFFF" : colors.textPrimary,
                      }}
                    >
                      {a.full_name}
                    </Text>
                  </PressableItem>
                );
              })}
            </View>
          )}

          {form.ayudantes.map((a, i) => (
            <Animated.View
              key={a.user_id}
              entering={FadeInDown.springify()
                .damping(18)
                .delay(i * 60)}
              style={styles.permisoCard(colors)}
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
                {a.nombre}
              </Text>
              {PERMISOS_CLASE.map((p) => (
                <View key={p.key} style={styles.permisoRow}>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        color: colors.textPrimary,
                        fontSize: 14,
                        fontWeight: "600",
                      }}
                    >
                      {p.label}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{ color: colors.textTertiary, fontSize: 12 }}
                    >
                      {p.descripcion}
                    </Text>
                  </View>
                  <Switch
                    value={a[p.key]}
                    onValueChange={(v) => {
                      triggerHaptic(HAPTIC.selection);
                      form.cambiarPermisoAyudante(a.user_id, p.key, v);
                    }}
                    trackColor={{
                      false: colors.borderStrong,
                      true: colors.primary,
                    }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ))}
            </Animated.View>
          ))}
        </>
      )}

      <View style={{ marginTop: spacing.xl }}>
        <Button
          label={submitLabel}
          onPress={manejarSubmit}
          loading={guardando}
          fullWidth
          size="lg"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: (colors) => ({
    fontSize: 15,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: 4,
  }),
  hint: (colors) => ({
    color: colors.textTertiary,
    fontSize: 12.5,
    marginBottom: 8,
  }),
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  chip: (colors, activo) => ({
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 13,
    borderCurve: "continuous",
    borderWidth: 1.5,
    borderColor: activo ? colors.primary : colors.border,
    backgroundColor: activo ? colors.primary : colors.surface,
  }),
  permisoCard: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  }),
  permisoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
});
