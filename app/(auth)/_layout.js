import { Stack } from "expo-router";

// SDK 58: initialRouteName fue eliminado; el ancla reemplaza esa función.
export const unstable_settings = {
  anchor: "login",
};

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
    </Stack>
  );
}
