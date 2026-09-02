import { useEffect, useState } from "react";
import {
  getMaestrosDisponibles,
  getAsistentesDisponibles,
} from "../../services/api/subaseQuerrys/usersQueries";

export function useClassForm({ mode = "create", claseInicial = null } = {}) {
  const esCreacion = mode === "create";

  const [nombre, setNombre] = useState(claseInicial?.name ?? "");
  const [descripcion, setDescripcion] = useState(
    claseInicial?.description ?? "",
  );
  const [edadMin, setEdadMin] = useState(
    claseInicial?.min_age == null ? "" : String(claseInicial.min_age),
  );
  const [edadMax, setEdadMax] = useState(
    claseInicial?.max_age == null ? "" : String(claseInicial.max_age),
  );

  const [maestros, setMaestros] = useState([]);
  const [titularId, setTitularId] = useState(null);
  const [asistentesDisponibles, setAsistentesDisponibles] = useState([]);
  const [ayudantes, setAyudantes] = useState([]);

  useEffect(() => {
    if (!esCreacion) return undefined;
    let activo = true;
    (async () => {
      const [maestros, asistentes] = await Promise.all([
        getMaestrosDisponibles().catch(() => []),
        getAsistentesDisponibles().catch(() => []),
      ]);
      if (!activo) return;
      setMaestros(maestros);
      setAsistentesDisponibles(asistentes);
    })();
    return () => {
      activo = false;
    };
  }, [esCreacion]);

  const alternarAyudante = (a) => {
    setAyudantes((prev) =>
      prev.some((x) => x.user_id === a.id)
        ? prev.filter((x) => x.user_id !== a.id)
        : [
            ...prev,
            {
              user_id: a.id,
              nombre: a.full_name,
              puede_registrar: true,
              puede_gestionar_matriculas: false,
              puede_gestionar_dinero: false,
            },
          ],
    );
  };

  const cambiarPermisoAyudante = (userId, permiso, valor) => {
    setAyudantes((prev) =>
      prev.map((x) => (x.user_id === userId ? { ...x, [permiso]: valor } : x)),
    );
  };

  const validar = () => {
    if (!nombre.trim()) return "El nombre de la clase es obligatorio.";
    if (esCreacion && !titularId)
      return "Selecciona el maestro encargado de la clase.";

    const min = edadMin.trim() === "" ? null : Number(edadMin);
    const max = edadMax.trim() === "" ? null : Number(edadMax);
    if (
      (min !== null && Number.isNaN(min)) ||
      (max !== null && Number.isNaN(max))
    ) {
      return "El rango de edad debe ser un número válido.";
    }
    if (min !== null && min < 0) {
      return "La edad mínima no puede ser negativa.";
    }
    if (max !== null && max < 0) {
      return "La edad máxima no puede ser negativa.";
    }
    if (min !== null && max !== null && max < min) {
      return "La edad máxima no puede ser menor que la mínima.";
    }
    return null;
  };

  /** Construye el payload para crear o actualizar según el modo. */
  const obtenerDatos = () => ({
    name: nombre.trim(),
    description: descripcion.trim(),
    min_age: edadMin.trim() === "" ? null : Number(edadMin),
    max_age: edadMax.trim() === "" ? null : Number(edadMax),
    ...(esCreacion ? { titular_id: titularId, ayudantes } : {}),
  });

  return {
    esCreacion,
    nombre,
    setNombre,
    descripcion,
    setDescripcion,
    edadMin,
    setEdadMin,
    edadMax,
    setEdadMax,
    maestros,
    titularId,
    setTitularId,
    asistentesDisponibles,
    ayudantes,
    alternarAyudante,
    cambiarPermisoAyudante,
    validar,
    obtenerDatos,
  };
}
