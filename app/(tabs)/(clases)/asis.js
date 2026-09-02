import { RegistrarAsisScreen } from "../../../src/screens/RegistrarAsisScreen";
import { useLocalSearchParams } from "expo-router";
import { View, Text, ActivityIndicator } from "react-native";
import { useEffect, useState } from "react";
import { getClassById } from "../../../services/api/subaseQuerrys/classQueries";

export default function RegistrarAsis() {
  const params = useLocalSearchParams();
  const [clase, setClase] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const data = await getClassById(params.claseId);
        if (activo) setClase(data);
      } catch (e) {
        console.error("Error al cargar la clase:", e);
        if (activo) setError(true);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [params.claseId]);

  if (cargando) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#0891b2" />
      </View>
    );
  }

  if (!clase || error) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text>Error: Datos de clase no válidos</Text>
      </View>
    );
  }
  return <RegistrarAsisScreen clase={clase} />;
}
