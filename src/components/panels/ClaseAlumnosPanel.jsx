import { View, Text, StyleSheet, Alert } from "react-native";
import logger from "../../utils/logger";
import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useTheme } from "../../theme/ThemeProvider";
import { useToast } from "../ui/Toast";
import { Icon, IconButton } from "../ui/Icon";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { BottomSheet } from "../ui/BottomSheet";
import { EmptyState } from "../ui/EmptyState";
import { SkeletonCard } from "../ui/Skeleton";
import { PickerModal } from "../ui/PickerModal";
import { mensajeAmigable } from "../../utils/errores";
import { calcularEdad, estaFueraDeRango } from "../../utils/fechas";
import { getMatriculadosClase } from "../../../services/api/subaseQuerrys/membersQueries";
import {
  cambiarEstadoMatricula,
  reassignStudent,
} from "../../../services/api/subaseQuerrys/classQueries";
import { getClassesByPeriod } from "../../../services/api/subaseQuerrys/reportQueries";
import { triggerHaptic, HAPTIC } from "../../utils/haptics";

export function ClaseAlumnosPanel({ clase, puedeGestionar }) {
  const toast = useToast();
  const { colors, spacing } = useTheme();

  const [alumnos, setAlumnos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const [alumnoOrigen, setAlumnoOrigen] = useState(null);
  const [clasesDestino, setClasesDestino] = useState([]);
  const [destinoId, setDestinoId] = useState(null);
  const [excepcionVisible, setExcepcionVisible] = useState(false);
  // Motivo opcional de la excepción; se pre-carga con el de la matrícula
  // actual porque la excepción viaja con el alumno al cambiar de aula.
  const [motivoExcepcion, setMotivoExcepcion] = useState("");

  const cargarAlumnos = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setAlumnos(await getMatriculadosClase(clase.id));
    } catch (error) {
      logger.error("Error cargando alumnos de la clase:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [clase.id]);

  useFocusEffect(
    useCallback(() => {
      cargarAlumnos();
    }, [cargarAlumnos]),
  );

  const abrirReasignar = async (alumno) => {
    triggerHaptic(HAPTIC.light);
    setAlumnoOrigen(alumno);
    setDestinoId(null);
    setMotivoExcepcion(alumno.motivoExcepcion || "");
    try {
      const todas = await getClassesByPeriod(clase.period_id);
      setClasesDestino(todas.filter((c) => c.id !== clase.id));
    } catch (error) {
      logger.error("Error cargando clases destino:", error);
      setClasesDestino([]);
    }
  };

  const destinoSeleccionado = clasesDestino.find((c) => c.id === destinoId);
  const edadOrigen = calcularEdad(alumnoOrigen?.birth_date);
  const fueraDeRango = estaFueraDeRango(edadOrigen, destinoSeleccionado);

  const cerrarSheets = () => {
    setExcepcionVisible(false);
    setAlumnoOrigen(null);
    setDestinoId(null);
    setMotivoExcepcion("");
  };

  const ejecutarReasignacion = async (conExcepcion) => {
    if (!alumnoOrigen || !destinoId) return;
    setProcesando(true);
    try {
      await reassignStudent(
        alumnoOrigen.enrollmentId,
        destinoId,
        conExcepcion,
        conExcepcion ? motivoExcepcion.trim() || null : null,
      );
      toast.success(
        `${alumnoOrigen.full_name} reasignado a ${destinoSeleccionado?.name}.`,
      );
      cerrarSheets();
      cargarAlumnos();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo reasignar al alumno."));
    } finally {
      setProcesando(false);
    }
  };

  const intentarReasignar = () => {
    if (!destinoId) {
      toast.warning("Selecciona el aula de destino.");
      return;
    }
    if (!fueraDeRango) {
      ejecutarReasignacion(false);
      return;
    }
    triggerHaptic(HAPTIC.warning);
    setExcepcionVisible(true);
  };

  const confirmarRetiro = (alumno) => {
    triggerHaptic(HAPTIC.warning);
    Alert.alert(
      "Retirar alumno",
      `¿Retirar a ${alumno.full_name} de ${clase.name}? Su historial de asistencias se conserva, pero dejará de aparecer en las listas.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Retirar",
          style: "destructive",
          onPress: async () => {
            try {
              await cambiarEstadoMatricula(alumno.enrollmentId, "retirado");
              toast.success("Alumno retirado de la clase.");
              cargarAlumnos();
            } catch (error) {
              toast.error(
                mensajeAmigable(error, "No se pudo retirar al alumno."),
              );
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View>
        <SkeletonCard avatar lines={2} />
        <SkeletonCard avatar lines={2} />
        <SkeletonCard avatar lines={2} />
      </View>
    );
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
          Error al cargar alumnos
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
          onPress={cargarAlumnos}
          variant="secondary"
          size="sm"
          style={{ marginTop: 14 }}
        />
      </View>
    );
  }

  if (alumnos.length === 0) {
    return (
      <EmptyState
        icon="person.2.fill"
        title="Sin alumnos activos"
        description="No hay matrículas activas en esta clase."
        style={{ paddingVertical: spacing.xl }}
      />
    );
  }

  return (
    <View>
      {!puedeGestionar && (
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textTertiary,
            fontSize: 12,
            marginBottom: spacing.md,
          }}
        >
          Solo puedes ver la lista. Para gestionar matrículas necesitas el
          permiso correspondiente.
        </Text>
      )}

      {alumnos.map((a) => {
        const edad = calcularEdad(a.birth_date);
        return (
          <View key={a.enrollmentId} style={styles.alumnoRow(colors)}>
            <View style={styles.alumnoIcon(colors)}>
              <Icon name="person.fill" size={16} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={{
                  fontWeight: "700",
                  fontSize: 14.5,
                  color: colors.textPrimary,
                }}
              >
                {a.full_name}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 2,
                }}
              >
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={{ color: colors.textSecondary, fontSize: 12 }}
                >
                  {edad !== null ? `${edad} años` : "Sin fecha de nacimiento"}
                  {a.allergies ? " · Alergias" : ""}
                </Text>
                {a.excepcionEdad && (
                  <Badge label="Excepción" variant="warning" size="sm" />
                )}
              </View>
            </View>
            {puedeGestionar && (
              <View style={styles.acciones}>
                <IconButton
                  name="arrow.right"
                  size={15}
                  accessibilityLabel={`Reasignar a ${a.full_name}`}
                  onPress={() => abrirReasignar(a)}
                />
                <IconButton
                  name="xmark"
                  size={15}
                  color={colors.error}
                  accessibilityLabel={`Retirar a ${a.full_name}`}
                  onPress={() => confirmarRetiro(a)}
                />
              </View>
            )}
          </View>
        );
      })}

      {/* Hoja de reasignación */}
      <BottomSheet
        visible={alumnoOrigen !== null && !excepcionVisible}
        onClose={() => setAlumnoOrigen(null)}
        title="Reasignar alumno"
        heightFraction={0.55}
      >
        {alumnoOrigen && (
          <>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: colors.textSecondary,
                fontSize: 13,
                marginBottom: spacing.md,
              }}
            >
              Mover a {alumnoOrigen.full_name} ({edadOrigen ?? "—"} años) a otra
              aula del periodo. El historial de asistencias anterior se
              conserva.
            </Text>

            <PickerModal
              label="Aula de destino"
              data={clasesDestino}
              selectedId={destinoId}
              onSelect={setDestinoId}
              placeholder="Selecciona la clase destino"
            />

            {destinoSeleccionado && (
              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  fontSize: 12,
                  fontWeight: "500",
                  marginTop: -spacing.md,
                  marginBottom: spacing.lg,
                  color: fueraDeRango ? colors.warning : colors.textSecondary,
                }}
              >
                Rango del aula: {destinoSeleccionado.min_age ?? "—"} a{" "}
                {destinoSeleccionado.max_age ?? "—"} años.
                {fueraDeRango ? " La edad queda fuera del rango." : ""}
              </Text>
            )}

            <Button
              label={fueraDeRango ? "REASIGNAR CON EXCEPCIÓN" : "REASIGNAR"}
              onPress={intentarReasignar}
              loading={procesando}
              fullWidth
              size="lg"
            />
          </>
        )}
      </BottomSheet>

      {/* Confirmación de excepción de edad */}
      <BottomSheet
        visible={excepcionVisible}
        onClose={cerrarSheets}
        title="Edad fuera del rango"
        heightFraction={0.55}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{
            color: colors.textSecondary,
            fontSize: 14,
            marginBottom: spacing.lg,
          }}
        >
          {alumnoOrigen?.full_name} tiene {edadOrigen ?? "—"} años y el rango de{" "}
          {destinoSeleccionado?.name} es de{" "}
          {destinoSeleccionado?.min_age ?? "—"} a{" "}
          {destinoSeleccionado?.max_age ?? "—"} años. ¿Deseas reasignarlo con
          excepción?
        </Text>
        <Input
          label="Motivo de la excepción (opcional)"
          value={motivoExcepcion}
          onChangeText={setMotivoExcepcion}
          placeholder="Ej. discapacidad intelectual, indicación del pastorado..."
          multiline
        />
        <View style={{ gap: 10, marginTop: spacing.lg }}>
          <Button
            label="REASIGNAR CON EXCEPCIÓN"
            onPress={() => ejecutarReasignacion(true)}
            loading={procesando}
            fullWidth
          />
          <Button
            label="Cancelar"
            variant="ghost"
            onPress={() => setExcepcionVisible(false)}
            fullWidth
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  alumnoRow: (colors) => ({
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  }),
  alumnoIcon: (colors) => ({
    backgroundColor: colors.primaryLight,
    padding: 9,
    borderRadius: 999,
    marginRight: 12,
  }),
  acciones: {
    flexDirection: "row",
    gap: 6,
  },
});
