import { useCallback, useEffect, useMemo, useReducer } from "react";
import logger from "../utils/logger";
import { getMembersClass } from "../../services/api/subaseQuerrys/membersQueries";
import {
  guardarRegistroOffline,
  getMisPermisosClase,
  getSessionDetail,
  getSessionLockState,
  getActivePeriod,
} from "../../services/api/subaseQuerrys/classQueries";
import { useOffline } from "../offline/OfflineContext";
import { esErrorRed, mensajeAmigable } from "../utils/errores";
import { useAuth } from "../auth/AuthContext";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esUUIDValido = (v) => typeof v === "string" && UUID_REGEX.test(v);

export const formatearFechaSesion = (fechaISO) => {
  if (!fechaISO) return "";
  const date = new Date(`${fechaISO}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fechaISO || "";
  const texto = date.toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const aFechaISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const crearEstadoInicial = () => ({
  alumnos: [],
  loading: true,
  guardando: false,
  sesionBloqueada: false,
  sinSesion: false,
  errorEnvio: null,
  permisos: null,
  fechaSesion: new Date(),
  mostrarDatePicker: false,
  periodoRango: null,
  asistencias: {},
  temaClase: "",
  observacion: "",
  asistenciaMaestra: true,
  ofrenda: "",
});

function asisReducer(state, action) {
  switch (action.type) {
    case "setupAlumnos":
      return { ...state, alumnos: action.alumnos };
    case "setLoading":
      return { ...state, loading: action.loading };
    case "setGuardando":
      return { ...state, guardando: action.guardando };
    case "setSesionBloqueada":
      return { ...state, sesionBloqueada: action.bloqueada };
    case "setSinSesion":
      return { ...state, sinSesion: action.sinSesion };
    case "setErrorEnvio":
      return { ...state, errorEnvio: action.errorEnvio };
    case "setPermisos":
      return { ...state, permisos: action.permisos };
    case "setFechaSesion":
      return { ...state, fechaSesion: action.fecha };
    case "setMostrarDatePicker":
      return { ...state, mostrarDatePicker: action.mostrar };
    case "setPeriodoRango":
      return { ...state, periodoRango: action.periodoRango };
    case "setAsistencias":
      return { ...state, asistencias: action.asistencias };
    case "setTema":
      return { ...state, temaClase: action.tema };
    case "setObservacion":
      return { ...state, observacion: action.observacion };
    case "setAsistenciaMaestra":
      return { ...state, asistenciaMaestra: action.valor };
    case "setOfrenda":
      return { ...state, ofrenda: action.ofrenda };
    case "efectoCambioAsistencia":
      return {
        ...state,
        asistencias: { ...state.asistencias, [action.id]: action.estado },
      };
    default:
      return state;
  }
}

export function useRegistrarAsistencia({
  clase,
  readOnly = false,
  sesionFecha = null,
  colors,
  router,
}) {
  const { profile } = useAuth();
  const { estaOffline, errores, registrarOffline } = useOffline();

  const esAdmin = profile?.role === "admin";
  const esDomingoHoy = new Date().getDay() === 0;
  const puedeRegistrarHoy = esAdmin || esDomingoHoy;

  const [state, dispatch] = useReducer(
    asisReducer,
    undefined,
    crearEstadoInicial,
  );

  const {
    alumnos,
    loading,
    guardando,
    sesionBloqueada,
    sinSesion,
    errorEnvio,
    permisos,
    fechaSesion,
    mostrarDatePicker,
    periodoRango,
    asistencias,
    temaClase,
    observacion,
    asistenciaMaestra,
    ofrenda,
  } = state;

  const sinPermisoRegistrar = permisos !== null && !permisos.puede_registrar;
  const puedeGestionarDinero = permisos
    ? permisos.puede_gestionar_dinero
    : true;
  const bloqueado =
    readOnly || sesionBloqueada || sinPermisoRegistrar || !puedeRegistrarHoy;

  useEffect(() => {
    if (!esAdmin || readOnly) return undefined;
    let activo = true;
    (async () => {
      try {
        const periodo = await getActivePeriod();
        if (activo && periodo?.start_date && periodo?.end_date) {
          dispatch({
            type: "setPeriodoRango",
            periodoRango: {
              inicio: new Date(`${periodo.start_date}T00:00:00`),
              fin: new Date(`${periodo.end_date}T00:00:00`),
            },
          });
        }
      } catch (e) {
        logger.error("Error cargando periodo para el selector:", e);
      }
    })();
    return () => {
      activo = false;
    };
  }, [esAdmin, readOnly]);

  const banners = useMemo(() => {
    const result = [];
    if (!puedeRegistrarHoy && !readOnly) {
      result.push({
        key: "soloDomingos",
        variant: colors.warningLight,
        color: colors.warning,
        icon: "calendar",
        text: "Hoy no es domingo. Las asistencias se registran solo los domingos; el administrador puede registrar cualquier día del periodo lectivo.",
      });
    }
    if (readOnly) {
      result.push({
        key: "readOnly",
        variant: colors.primaryLight,
        color: colors.primaryDark,
        icon: "eye.slash",
        text: `Vista de solo lectura · Sesión del ${formatearFechaSesion(sesionFecha)}`,
      });
    }
    if (estaOffline) {
      result.push({
        key: "offline",
        variant: colors.warningLight,
        color: colors.warning,
        icon: "wifi.slash",
        text: "Sin conexión: el registro se guardará y sincronizará automáticamente.",
      });
    }
    if (sesionBloqueada) {
      result.push({
        key: "bloqueada",
        variant: colors.errorLight,
        color: colors.error,
        icon: "lock.fill",
        text: "Esta sesión ya fue enviada y está bloqueada. Solo el administrador puede reabrirla.",
      });
    }
    if (sinPermisoRegistrar) {
      result.push({
        key: "sinPermiso",
        variant: colors.errorLight,
        color: colors.error,
        icon: "exclamationmark.circle.fill",
        text: "No tienes permiso para registrar asistencia en esta clase.",
      });
    }
    if (errorEnvio) {
      result.push({
        key: "errorEnvio",
        variant: colors.errorLight,
        color: colors.error,
        icon: "exclamationmark.triangle.fill",
        text: errorEnvio,
      });
    }
    if (errores.length > 0) {
      result.push({
        key: "erroresSync",
        variant: colors.warningLight,
        color: colors.warning,
        icon: "arrow.clockwise",
        text:
          errores.length === 1
            ? "1 operación pendiente falló al sincronizar. Revisa los datos e intenta de nuevo."
            : `${errores.length} operaciones pendientes fallaron al sincronizar. Revisa los datos e intenta de nuevo.`,
      });
    }
    return result;
  }, [
    puedeRegistrarHoy,
    readOnly,
    estaOffline,
    sesionBloqueada,
    sinPermisoRegistrar,
    errorEnvio,
    errores,
    colors,
    sesionFecha,
  ]);

  const manejarCambioAsis = useCallback((id, estado) => {
    dispatch({ type: "efectoCambioAsistencia", id, estado });
  }, []);

  const setErrorEnvio = useCallback(
    (errorEnvio) => dispatch({ type: "setErrorEnvio", errorEnvio }),
    [],
  );
  const setFechaSesion = useCallback(
    (fecha) => dispatch({ type: "setFechaSesion", fecha }),
    [],
  );
  const setMostrarDatePicker = useCallback(
    (mostrar) => dispatch({ type: "setMostrarDatePicker", mostrar }),
    [],
  );
  const setTemaClase = useCallback(
    (tema) => dispatch({ type: "setTema", tema }),
    [],
  );
  const setobservacion = useCallback(
    (observacion) => dispatch({ type: "setObservacion", observacion }),
    [],
  );
  const setAsistenciaMaestra = useCallback(
    (valor) => dispatch({ type: "setAsistenciaMaestra", valor }),
    [],
  );
  const setOfrenda = useCallback(
    (ofrenda) => dispatch({ type: "setOfrenda", ofrenda }),
    [],
  );

  const handleRegister = async () => {
    if (readOnly) return {};
    dispatch({ type: "setErrorEnvio", errorEnvio: null });
    if (!temaClase.trim()) {
      return { toastWarning: "Por favor ingresa el tema de la clase." };
    }

    const today = aFechaISO(fechaSesion);
    const monto = parseFloat(ofrenda) || 0;

    const asistenciasArray = Object.entries(asistencias).map(
      ([student_id, status]) => ({
        student_id,
        status: status === "tarde" ? "tardanza" : status,
      }),
    );

    const payloadRpc = {
      p_payload: {
        class_id: clase.id.trim(),
        date: today,
        topic: temaClase.trim(),
        observations: observacion.trim(),
        asistencias: asistenciasArray,
        asistencia_maestra: asistenciaMaestra,
        ofrenda: monto,
      },
    };

    if (!esUUIDValido(payloadRpc.p_payload.class_id)) {
      logger.error(
        "class_id inválido:",
        payloadRpc.p_payload.class_id,
        "clase:",
        clase,
      );
      return { error: "ID de clase inválido. Selecciona una clase válida." };
    }

    for (const a of asistenciasArray) {
      if (!esUUIDValido(a.student_id)) {
        logger.error("student_id inválido:", a.student_id);
        return {
          error: "ID de alumno inválido en la lista. Recarga la pantalla.",
        };
      }
    }

    const irACompleto = (offline) => {
      router.replace({
        pathname: "/complete",
        params: {
          fecha: today,
          clase: clase.name,
          total: String(asistenciasArray.length),
          presentes: String(totalPresentes),
          tardanzas: String(totalTardes),
          ausentes: String(totalAusentes),
          justificados: String(totalJustificados),
          ofrenda: String(monto),
          offline: String(offline),
        },
      });
    };

    try {
      dispatch({ type: "setGuardando", guardando: true });

      if (estaOffline) {
        await registrarOffline("guardar_registro_offline", payloadRpc);
        irACompleto(true);
        return {};
      }

      try {
        await guardarRegistroOffline(payloadRpc.p_payload);
      } catch (error) {
        if (esErrorRed(error)) {
          await registrarOffline("guardar_registro_offline", payloadRpc);
          irACompleto(true);
          return {};
        }
        throw error;
      }

      irACompleto(false);
    } catch (error) {
      logger.error("Error completo:", error);
      const msg = mensajeAmigable(error, "No se pudo guardar el registro.");
      dispatch({ type: "setErrorEnvio", errorEnvio: msg });
      return { error: msg };
    } finally {
      dispatch({ type: "setGuardando", guardando: false });
    }
    return {};
  };

  useEffect(() => {
    if (readOnly) return undefined;
    let activo = true;
    (async () => {
      try {
        const hoy = new Date().toISOString().split("T")[0];
        const bloqueada = await getSessionLockState(clase.id, hoy);
        if (activo)
          dispatch({
            type: "setSesionBloqueada",
            bloqueada: Boolean(bloqueada),
          });
      } catch (e) {
        logger.error("Error verificando bloqueo de sesión:", e);
      }
    })();
    return () => {
      activo = false;
    };
  }, [clase.id, readOnly]);

  useEffect(() => {
    if (readOnly) return undefined;
    let activo = true;
    (async () => {
      const p = await getMisPermisosClase(clase.id);
      if (activo) dispatch({ type: "setPermisos", permisos: p });
    })();
    return () => {
      activo = false;
    };
  }, [clase.id, readOnly]);

  useEffect(() => {
    if (!readOnly) return undefined;
    let activo = true;
    (async () => {
      try {
        dispatch({ type: "setLoading", loading: true });
        const detalle = await getSessionDetail(clase.id, sesionFecha);
        if (!activo) return;
        if (!detalle) {
          dispatch({ type: "setSinSesion", sinSesion: true });
          return;
        }
        dispatch({
          type: "setupAlumnos",
          alumnos: detalle.asistencias.map((a) => ({
            id: a.student_id,
            full_name: a.student?.full_name || "Alumno",
            birth_date: a.student?.birth_date ?? null,
            photo_url: a.student?.photo_url ?? null,
          })),
        });
        const mapa = {};
        detalle.asistencias.forEach((a) => {
          mapa[a.student_id] = a.status;
        });
        dispatch({ type: "setAsistencias", asistencias: mapa });
        dispatch({ type: "setTema", tema: detalle.topic });
        dispatch({ type: "setObservacion", observacion: detalle.observations });
        if (detalle.asistenciaMaestra !== null) {
          dispatch({
            type: "setAsistenciaMaestra",
            valor: detalle.asistenciaMaestra,
          });
        }
        dispatch({
          type: "setOfrenda",
          ofrenda: detalle.ofrenda > 0 ? String(detalle.ofrenda) : "",
        });
        dispatch({
          type: "setSesionBloqueada",
          bloqueada: detalle.isLocked,
        });
      } catch (e) {
        logger.error("Error cargando detalle de la sesión:", e);
        if (activo)
          dispatch({
            type: "setErrorEnvio",
            errorEnvio: mensajeAmigable(e, "No se pudo cargar la sesión."),
          });
      } finally {
        if (activo) dispatch({ type: "setLoading", loading: false });
      }
    })();
    return () => {
      activo = false;
    };
  }, [readOnly, clase.id, sesionFecha]);

  useEffect(() => {
    if (readOnly) return undefined;
    async function loadMembers() {
      try {
        dispatch({ type: "setLoading", loading: true });
        const data = await getMembersClass(clase.id);
        dispatch({ type: "setupAlumnos", alumnos: data });
        const inicial = {};
        data.forEach((al) => (inicial[al.id] = "ausente"));
        dispatch({ type: "setAsistencias", asistencias: inicial });
      } catch (err) {
        logger.error("Error cargando alumnos:", err);
      } finally {
        dispatch({ type: "setLoading", loading: false });
      }
    }
    loadMembers();
  }, [clase.id, readOnly]);

  // Derivaciones baratas sobre un mapa pequeño: se calculan en cada render
  // (React Compiler las memoiza; los useMemo manuales chocaban con él).
  const totalPresentes = Object.values(asistencias).filter(
    (v) => v === "presente",
  ).length;
  const totalTardes = Object.values(asistencias).filter(
    (v) => v === "tardanza",
  ).length;
  const totalAusentes = Object.values(asistencias).filter(
    (v) => v === "ausente",
  ).length;
  const totalJustificados = Object.values(asistencias).filter(
    (v) => v === "justificado",
  ).length;

  const dataEstadisticas = useMemo(
    () => [
      totalPresentes,
      totalTardes,
      totalAusentes,
      totalPresentes + totalTardes,
      totalJustificados,
    ],
    [totalPresentes, totalTardes, totalAusentes, totalJustificados],
  );

  return {
    esAdmin,
    puedeRegistrarHoy,
    alumnos,
    loading,
    guardando,
    sesionBloqueada,
    sinSesion,
    errorEnvio,
    setErrorEnvio,
    permisos,
    fechaSesion,
    setFechaSesion,
    mostrarDatePicker,
    setMostrarDatePicker,
    periodoRango,
    asistencias,
    temaClase,
    setTemaClase,
    observacion,
    setobservacion,
    asistenciaMaestra,
    setAsistenciaMaestra,
    ofrenda,
    setOfrenda,
    sinPermisoRegistrar,
    puedeGestionarDinero,
    bloqueado,
    banners,
    manejarCambioAsis,
    handleRegister,
    totalPresentes,
    totalTardes,
    totalAusentes,
    totalJustificados,
    dataEstadisticas,
  };
}
