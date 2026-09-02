import { CompleteScreen } from "../../../src/screens/CompleteScreen";
import { useLocalSearchParams } from "expo-router";

export default function Complete() {
  const params = useLocalSearchParams();

  const resumen = {
    fecha: params.fecha || null,
    clase: params.clase || null,
    total: Number(params.total) || 0,
    presentes: Number(params.presentes) || 0,
    tardanzas: Number(params.tardanzas) || 0,
    ausentes: Number(params.ausentes) || 0,
    justificados: Number(params.justificados) || 0,
    ofrenda: Number(params.ofrenda) || 0,
    offline: params.offline === "true",
  };

  return <CompleteScreen resumen={resumen} />;
}
