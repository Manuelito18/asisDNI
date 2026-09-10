import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabase } from "../../services/supabase/supabase";
import { clearCache } from "../data/queryCache";

// ===== CONTEXTOS SEPARADOS =====

// Estado: cambia poco (login/logout)
const AuthStateContext = createContext({
  session: null,
  profile: null,
  loading: true,
});

// Acciones: estables (referencias estables)
const AuthActionsContext = createContext({
  signIn: async () => {},
  signOut: async () => {},
  refreshProfile: async () => null,
});

// ===== HOOKS PÚBLICOS =====

// Estado (consumidores que solo leen session/profile/loading)
export const useAuthState = () => useContext(AuthStateContext);

// Acciones (consumidores que solo disparan signIn/signOut/refresh)
export const useAuthActions = () => useContext(AuthActionsContext);

// Compatibilidad total: useAuth() fusiona ambos
export const useAuth = () => {
  const state = useContext(AuthStateContext);
  const actions = useContext(AuthActionsContext);
  return { ...state, ...actions };
};

// ===== PROVIDER =====

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId) => {
    // Sin userId no hay nada que limpiar: el cierre de sesión ya pone
    // `profile` a null en onAuthStateChange.
    if (!userId) return null;
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (!error && data) {
      // REQ 1.3: cuenta desactivada por un admin => no se permite continuar
      // con sesión. Se cierra la sesión local de inmediato.
      if (data.is_active === false) {
        await supabase.auth.signOut();
        setProfile(null);
        return null;
      }
      setProfile(data);
    }
    return data || null;
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
      if (data.session?.user) loadProfile(data.session.user.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (!newSession) {
        setProfile(null);
        setLoading(false);
      } else {
        // El perfil se carga en el callback del evento de auth (sistema
        // externo), no en el cuerpo del efecto.
        loadProfile(newSession.user.id);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    // Nueva sesión: descarta caché de queries de la sesión anterior (RLS).
    clearCache();
    return data;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    clearCache();
  }, []);

  const refreshProfile = useCallback(
    () => loadProfile(session?.user?.id),
    [session, loadProfile],
  );

  // Estado value (cambia solo en login/logout/profile change)
  const stateValue = useMemo(
    () => ({ session, profile, loading }),
    [session, profile, loading],
  );

  // Acciones value (estable - nunca cambia de identidad)
  const actionsValue = useMemo(
    () => ({ signIn, signOut, refreshProfile }),
    [signIn, signOut, refreshProfile],
  );

  return (
    <AuthStateContext.Provider value={stateValue}>
      <AuthActionsContext.Provider value={actionsValue}>
        {children}
      </AuthActionsContext.Provider>
    </AuthStateContext.Provider>
  );
}
// Como 4 horas para que gpt lo haga en 5 min, chamanooooo :C
export default AuthProvider;
