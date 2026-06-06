// =============================================================
// src/contexts/AuthContext.tsx
// Context de autenticación + rol de usuario.
// Roles: 'admin' | 'consulta'
// =============================================================

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { UsuarioPerfil, UserRol } from '../types';

// ------------------------------------------------------------------
// TIPOS DEL CONTEXTO
// ------------------------------------------------------------------

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  perfil: UsuarioPerfil | null;
  cargando: boolean;
  sessionChecked: boolean; // true una vez que se verificó la sesión inicial

  // Helpers de rol
  esAdmin: boolean;
  rol: UserRol | null;

  // Acciones
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  recargarPerfil: () => Promise<void>;
}

// ------------------------------------------------------------------
// CONTEXTO
// ------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue | null>(null);

// ------------------------------------------------------------------
// PROVIDER
// ------------------------------------------------------------------

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,           setUser]           = useState<User | null>(null);
  const [session,        setSession]        = useState<Session | null>(null);
  const [perfil,         setPerfil]         = useState<UsuarioPerfil | null>(null);
  const [cargando,       setCargando]       = useState(true);
  const [sessionChecked, setSessionChecked] = useState(false);
  const cacheRef = useRef<Map<string, UsuarioPerfil>>(new Map());

  // Carga el perfil de la BD para el usuario autenticado
  const cargarPerfil = useCallback(async (userId: string): Promise<UsuarioPerfil | null> => {
    // Usar caché para evitar queries múltiples en el mismo ciclo
    const cached = cacheRef.current.get(userId);
    if (cached) { setPerfil(cached); return cached; }

    const { data, error } = await supabase
      .from('usuarios_perfil')
      .select('*')
      .eq('user_id', userId)
      .eq('activo', true)
      .single();

    if (error || !data) {
      setPerfil(null);
      return null;
    }

    const p = data as UsuarioPerfil;
    cacheRef.current.set(userId, p);
    setPerfil(p);
    return p;
  }, []);

  const recargarPerfil = useCallback(async () => {
    if (user) {
      cacheRef.current.delete(user.id); // forzar recarga desde BD
      await cargarPerfil(user.id);
    }
  }, [user, cargarPerfil]);

  // Sincronización con Supabase Auth
  useEffect(() => {
    let mounted = true;

    // 1. Sesión inicial (persistida en localStorage)
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await cargarPerfil(session.user.id);
      }
      setCargando(false);
      setSessionChecked(true);
    });

    // 2. Escuchar cambios de sesión posteriores
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;

        if (event === 'INITIAL_SESSION') return; // ya manejado arriba

        setSession(session);
        setUser(session?.user ?? null);

        if (event === 'SIGNED_OUT') {
          cacheRef.current.clear();
          setPerfil(null);
          setCargando(false);
          setSessionChecked(true);
          return;
        }

        if (session?.user) {
          // Invalidar caché al refrescar token
          if (event === 'TOKEN_REFRESHED') {
            cacheRef.current.delete(session.user.id);
          }
          await cargarPerfil(session.user.id);
        } else {
          setPerfil(null);
        }

        setCargando(false);
        setSessionChecked(true);
      }
    );

    return () => { mounted = false; subscription.unsubscribe(); };
  }, [cargarPerfil]);

  // Acciones
  const signIn = useCallback(async (
    email: string,
    password: string
  ): Promise<{ error: string | null }> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        return { error: 'Email o contraseña incorrectos.' };
      }
      if (error.message.includes('Email not confirmed')) {
        return { error: 'Debés confirmar tu email antes de ingresar.' };
      }
      if (error.message.includes('Too many requests')) {
        return { error: 'Demasiados intentos. Esperá unos minutos.' };
      }
      return { error: 'Error al ingresar. Intentá de nuevo.' };
    }

    if (!data.session) {
      return { error: 'No se pudo iniciar sesión. Intentá de nuevo.' };
    }

    // Verificar que tenga perfil activo
    const p = await cargarPerfil(data.session.user.id);
    if (!p) {
      await supabase.auth.signOut();
      return { error: 'Sin acceso configurado. Contactá al administrador.' };
    }

    return { error: null };
  }, [cargarPerfil]);

  const signOut = useCallback(async () => {
    cacheRef.current.clear();
    await supabase.auth.signOut();
    setPerfil(null);
  }, []);

  const rol     = perfil?.rol ?? null;
  const esAdmin = rol === 'admin';

  return (
    <AuthContext.Provider value={{
      user, session, perfil, cargando, sessionChecked,
      esAdmin, rol,
      signIn, signOut, recargarPerfil,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// ------------------------------------------------------------------
// HOOK
// ------------------------------------------------------------------

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
