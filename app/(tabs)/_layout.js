import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../../src/theme/ThemeProvider";
import { triggerHaptic, HAPTIC } from "../../src/utils/haptics";

const TAB_ICONS = {
  index: ["home-outline", "home"],
  "(clases)": ["book-outline", "book"],
  "(miembros)": ["people-outline", "people"],
  vFinanzas: ["cash-outline", "cash"],
  vUser: ["person-outline", "person"],
};

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const resetOnTabPress = (e) => {
    if (Platform.OS !== "web") triggerHaptic(HAPTIC.selection);
    const navigation = e?.navigation;
    if (navigation && typeof navigation.popToTop === "function") {
      navigation.popToTop();
    }
  };

  return (
    <Tabs
      screenOptions={{
        headerShadowVisible: false,
        headerTitleStyle: {
          fontWeight: "700",
          color: colors.textPrimary,
        },
        headerStyle: {
          backgroundColor: colors.background,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          elevation: 0,
          height: 64 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(8, insets.bottom + 8),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={TAB_ICONS.index[focused ? 1 : 0]}
              size={23}
              color={focused ? colors.primary : colors.textTertiary}
            />
          ),
        }}
        listeners={{ tabPress: resetOnTabPress }}
      />
      <Tabs.Screen
        name="(clases)"
        options={{
          title: "Clases",
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={TAB_ICONS["(clases)"][focused ? 1 : 0]}
              size={23}
              color={focused ? colors.primary : colors.textTertiary}
            />
          ),
        }}
        listeners={{ tabPress: resetOnTabPress }}
      />
      <Tabs.Screen
        name="(miembros)"
        options={{
          title: "Miembros",
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={TAB_ICONS["(miembros)"][focused ? 1 : 0]}
              size={23}
              color={focused ? colors.primary : colors.textTertiary}
            />
          ),
        }}
        listeners={{ tabPress: resetOnTabPress }}
      />
      <Tabs.Screen
        name="vFinanzas"
        options={{
          title: "Finanzas",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={TAB_ICONS.vFinanzas[focused ? 1 : 0]}
              size={23}
              color={focused ? colors.primary : colors.textTertiary}
            />
          ),
        }}
        listeners={{ tabPress: resetOnTabPress }}
      />
      <Tabs.Screen
        name="vUser"
        options={{
          title: "Perfil",
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={TAB_ICONS.vUser[focused ? 1 : 0]}
              size={23}
              color={focused ? colors.primary : colors.textTertiary}
            />
          ),
        }}
        listeners={{ tabPress: resetOnTabPress }}
      />
    </Tabs>
  );
}
