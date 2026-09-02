import { View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";

export function Divider({
  orientation = "horizontal",
  inset = false,
  thickness = 1,
  spacing = 0,
  color,
  style,
}) {
  const { colors } = useTheme();
  const lineColor = color || colors.border;

  const isHorizontal = orientation === "horizontal";

  return (
    <View
      style={[
        {
          backgroundColor: lineColor,
          [isHorizontal ? "height" : "width"]: thickness,
          [isHorizontal ? "width" : "height"]: "auto",
          alignSelf: isHorizontal ? "stretch" : "auto",
          marginHorizontal: isHorizontal && inset ? 16 : 0,
          marginVertical: isHorizontal ? spacing : 0,
          marginLeft: !isHorizontal && inset ? 16 : undefined,
        },
        style,
      ]}
    />
  );
}
