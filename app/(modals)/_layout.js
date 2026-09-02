import { Stack } from "expo-router";
import { useTheme } from "../../src/theme/ThemeProvider";

const TITLES = {
  auditoria: "Auditoría",
  gestionUsuarios: "Gestión de Usuarios",
  nuevaTransaccion: "Nueva Transacción",
  nuevoAlumno: "Nuevo Alumno",
  nuevoApoderado: "Nuevo Apoderado",
  nuevoPeriodo: "Nuevo Periodo",
  nuevoUsuario: "Nuevo Usuario",
};

export default function ModalsLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        presentation: "modal",
        headerShown: true,
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: "700", color: colors.textPrimary },
        headerStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      {Object.entries(TITLES).map(([name, title]) => (
        <Stack.Screen key={name} name={name} options={{ title }} />
      ))}
    </Stack>
  );
}
