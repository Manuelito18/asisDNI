import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";
import { mensajeAmigable } from "../../utils/errores";
import { updateClass } from "../../../services/api/subaseQuerrys/classQueries";
import { ClassForm } from "./ClassForm";

export function ClaseDetallesPanel({ clase, editable, onActualizada }) {
  const toast = useToast();
  const { colors } = useTheme();

  if (!editable) {
    return (
      <View style={styles.card(colors)}>
        <Fila
          label="Maestro titular"
          value={clase.main_teacher_name || "Sin asignar"}
        />
        <Fila
          label="Rango de edad"
          value={
            clase.min_age == null && clase.max_age == null
              ? "Sin rango definido"
              : `${clase.min_age ?? "—"} a ${clase.max_age ?? "—"} años`
          }
        />
        <Fila label="Alumnos activos" value={clase.alumnosCount} />
        <View style={styles.descripcionBox(colors)}>
          <View style={styles.descripcionIcon(colors)}>
            <Icon name="doc.text" size={15} color={colors.primaryDark} />
          </View>
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}
          >
            {clase.description || "Sin descripción."}
          </Text>
        </View>
      </View>
    );
  }

  const handleGuardar = async (datos) => {
    try {
      const actualizada = await updateClass(clase.id, {
        name: datos.name,
        description: datos.description,
        min_age: datos.min_age,
        max_age: datos.max_age,
      });
      onActualizada(actualizada);
      toast.success("Datos de la clase actualizados.");
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo actualizar la clase."));
    }
  };

  return (
    <ClassForm
      mode="edit"
      claseInicial={clase}
      onSubmit={handleGuardar}
      submitLabel="GUARDAR CAMBIOS"
    />
  );
}

function Fila({ label, value }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fila}>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{ color: colors.textSecondary, fontSize: 13.5 }}
      >
        {label}
      </Text>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          fontWeight: "700",
          fontSize: 13.5,
          color: colors.textPrimary,
          flex: 1,
          textAlign: "right",
        }}
        numberOfLines={2}
      >
        {value}
      </Text>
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
  fila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
  },
  descripcionBox: (colors) => ({
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginTop: 8,
  }),
  descripcionIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    padding: 7,
    borderRadius: 9,
  }),
});
