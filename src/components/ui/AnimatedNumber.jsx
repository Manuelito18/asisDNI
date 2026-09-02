import { Text } from "react-native";
import { useCounterAnimation } from "../../hooks/animations/useCounterAnimation";

export function AnimatedNumber({
  value = 0,
  duration = 900,
  decimals = 0,
  formatter,
  prefix = "",
  suffix = "",
  style,
}) {
  const numericValue = Number(value) || 0;

  const display = useCounterAnimation({
    to: numericValue,
    duration,
    decimals,
  });

  const formatted =
    typeof formatter === "function"
      ? formatter(display)
      : display.toLocaleString("es-PE", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        });

  return (
    <Text maxFontSizeMultiplier={1.4} style={style}>
      {`${prefix}${formatted}${suffix}`}
    </Text>
  );
}
