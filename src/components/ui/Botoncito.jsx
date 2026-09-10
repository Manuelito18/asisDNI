import { Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import { Icon } from "../ui/Icon";

export function Botoncito({
  onPress,
  texto = "BOTONCITO",
  loading = false,
  Icono = null,
  color = "cyan",
  pegao = false,
  disabled = false,
}) {
  const temas = {
    cyan: {
      base: "bg-cyan-600",
      active: "active:bg-cyan-700",
    },
    rojo: {
      base: "bg-red-600",
      active: "active:bg-pink-400",
    },
    gris: {
      base: "bg-gray-500",
      active: "active:bg-gray-600",
    },
  };
  const temaElegido = temas[color] || temas.cyan;

  const clasesFondo =
    loading || disabled
      ? "bg-gray-400"
      : `${temaElegido.base} ${temaElegido.active}`;

  const mipana = !pegao ? "py-5" : "py-3";
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading || disabled}
      className={`${clasesFondo} ${mipana} rounded-2xl items-center shadow-xl mb-3`}
    >
      {loading ? (
        <ActivityIndicator color="white" />
      ) : (
        <View className="flex-row items-center">
          {Icono ? (
            <Icono size={22} color="white" />
          ) : (
            <Icon name="plus.circle.fill" size={22} color="white" />
          )}
          <Text className="text-white font-bold text-lg ml-3">{texto}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
