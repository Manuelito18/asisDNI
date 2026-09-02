import { Stack } from "expo-router";
import { useTheme } from "../../../src/theme/ThemeProvider";

export default function MiembrosLayout() {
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
      <Stack.Screen name="index" options={{ title: "Miembros" }} />
      <Stack.Screen
        name="[id]"
        options={{
          title: "Perfil del Alumno",
          headerBackButtonDisplayMode: "default",
        }}
      />
    </Stack>
  );
}
