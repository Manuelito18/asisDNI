import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import {
  getActivePeriod,
  createClass,
  createClassStaff,
} from "../../services/api/subaseQuerrys/classQueries";
import { mensajeAmigable } from "../utils/errores";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "../components/ui/Icon";
import { useToast } from "../components/ui/Toast";
import { ClassForm } from "../components/panels/ClassForm";

export function NuevaClaseScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();

  const finalizar = () => {
    router.replace("/");
    router.dismissAll();
  };

  const handleCrear = async (datos) => {
    try {
      const periodo = await getActivePeriod();
      if (!periodo) {
        toast.error(
          "Sin periodo activo. Crea un periodo académico antes de registrar clases.",
        );
        return;
      }

      const newClase = await createClass({
        period_id: periodo.id,
        name: datos.name,
        description: datos.description,
        min_age: datos.min_age,
        max_age: datos.max_age,
      });

      const staffRows = [
        {
          class_id: newClase.id,
          user_id: datos.titular_id,
          role_in_class: "titular",
        },
      ];
      datos.ayudantes.forEach((a) =>
        staffRows.push({
          class_id: newClase.id,
          user_id: a.user_id,
          role_in_class: "asistente",
          puede_registrar: a.puede_registrar,
          puede_gestionar_matriculas: a.puede_gestionar_matriculas,
          puede_gestionar_dinero: a.puede_gestionar_dinero,
        }),
      );

      await createClassStaff(staffRows);

      toast.success("Clase registrada correctamente.");
      finalizar();
    } catch (error) {
      toast.error(mensajeAmigable(error, "No se pudo crear la clase."));
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            paddingTop: spacing.xxxl - 8,
            paddingBottom: 40,
          }}
        >
          <View style={{ alignItems: "center", marginBottom: spacing.xxxl }}>
            <View
              style={{
                backgroundColor: colors.primaryLight,
                borderRadius: 999,
                padding: 16,
              }}
            >
              <Icon name="book.fill" size={38} color={colors.primaryDark} />
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 24,
                fontWeight: "800",
                color: colors.textPrimary,
                marginTop: 14,
                letterSpacing: -0.3,
              }}
            >
              Nueva Clase
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                color: colors.textSecondary,
                marginTop: 4,
                fontSize: 13.5,
              }}
            >
              Completa los datos para crear la clase
            </Text>
          </View>

          <ClassForm
            mode="create"
            submitLabel="CREAR CLASE"
            onSubmit={handleCrear}
          />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
