import { Stack } from "expo-router";
import { useTheme } from "../../../src/theme/ThemeProvider";

export default function ClasesLayout() {
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: {
          fontWeight: "700",
          color: colors.textPrimary,
        },
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="index" options={{ title: "Panel de Clases" }} />
      <Stack.Screen name="clases" options={{ title: "Clases" }} />
      <Stack.Screen name="asis" options={{ title: "Registrar Asistencia" }} />
      <Stack.Screen name="sesion" options={{ title: "Detalle de Sesión" }} />
      <Stack.Screen name="reportes" options={{ title: "Reportes" }} />
      <Stack.Screen
        name="clases/[id]"
        options={{ title: "Administrar Clase" }}
      />
      <Stack.Screen
        name="complete"
        options={{ title: "Registro Exitoso", gestureEnabled: false }}
      />
      <Stack.Screen
        name="nuevaClase"
        options={{
          title: "Nueva Clase",
          presentation: "modal",
          headerBackButtonDisplayMode: "default",
        }}
      />
    </Stack>
  );
}
