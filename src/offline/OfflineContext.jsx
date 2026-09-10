// src/offline/OfflineContext.jsx — estado de conexión + cola offline
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import NetInfo from "@react-native-community/netinfo";
import {
  enqueueOperacion,
  contarPendientes,
  getErrores,
  sincronizarPendientes,
  reencolarTrasReLogin,
} from "../../services/offline/queue";
import { invalidateCache } from "../data/queryCache";

// ===== CONTEXTOS SEPARADOS =====

// Estado: cambia con eventos de red/sync
const OfflineStateContext = createContext({
  estaOffline: false,
  pendientes: 0,
  errores: [],
  sincronizando: false,
});

// Acciones: estables (referencias estables)
const OfflineActionsContext = createContext({
  sincronizar: async () => {},
  registrarOffline: async () => {},
  actualizarContador: async () => {},
});

// ===== PROVIDER =====

export function OfflineProvider({ children, session }) {
  const [estaOffline, setEstaOffline] = useState(false);
  const [pendientes, setPendientes] = useState(0);
  const [errores, setErrores] = useState([]);
  const [sincronizando, setSincronizando] = useState(false);
  const sincronizandoRef = useRef(false);

  const actualizarContador = useCallback(async () => {
    setPendientes(await contarPendientes());
    setErrores(await getErrores());
  }, []);

  const sincronizar = useCallback(async () => {
    if (!session || sincronizandoRef.current) {
      return { sincronizados: 0, fallaron: 0, restantes: pendientes };
    }
    sincronizandoRef.current = true;
    setSincronizando(true);
    try {
      const res = await sincronizarPendientes();
      await actualizarContador();
      if (res.sincronizados > 0) {
        // Cambiaron asistencias/ofrendas en el servidor: refrescar datos en caché.
        invalidateCache("classes");
        invalidateCache("reportes");
        invalidateCache("home");
        invalidateCache("finance");
      }
      return res;
    } finally {
      sincronizandoRef.current = false;
      setSincronizando(false);
    }
  }, [session, actualizarContador, pendientes]);

  // Flush inicial y recuento (si ya hay pendientes de sesiones anteriores)
  useEffect(() => {
    if (session) {
      reencolarTrasReLogin().then(() => {
        actualizarContador();
        sincronizar();
      });
    } else {
      Promise.resolve().then(actualizarContador);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Reaccionar a cambios de conectividad: al volver la red, sincronizar
  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const offline = !(
        state.isConnected && state.isInternetReachable !== false
      );
      setEstaOffline(offline);
      if (!offline) sincronizar();
    });
    return unsub;
  }, [sincronizar]);

  /** Registra una operación para sincronizar y reintenta de inmediato. */
  const registrarOffline = useCallback(
    async (operacion, payload) => {
      await enqueueOperacion(operacion, payload);
      await actualizarContador();
      sincronizar();
    },
    [actualizarContador, sincronizar],
  );

  // Estado value (cambia con eventos de red/sync)
  const stateValue = useMemo(
    () => ({ estaOffline, pendientes, errores, sincronizando }),
    [estaOffline, pendientes, errores, sincronizando],
  );

  // Acciones value (estable - referencias estables)
  const actionsValue = useMemo(
    () => ({ sincronizar, registrarOffline, actualizarContador }),
    [sincronizar, registrarOffline, actualizarContador],
  );

  return (
    <OfflineStateContext.Provider value={stateValue}>
      <OfflineActionsContext.Provider value={actionsValue}>
        {children}
      </OfflineActionsContext.Provider>
    </OfflineStateContext.Provider>
  );
}

// ===== HOOKS PÚBLICOS =====

export function useOfflineState() {
  return useContext(OfflineStateContext);
}

export function useOfflineActions() {
  return useContext(OfflineActionsContext);
}

export const useOffline = () => {
  const state = useContext(OfflineStateContext);
  const actions = useContext(OfflineActionsContext);
  return { ...state, ...actions };
};
