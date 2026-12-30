"use client";

import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { pickPrimaryRole, type AppRole } from "@/lib/auth/roles";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import type { Database } from "@/types/database.types";

export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  roles: AppRole[];
  primaryRole: AppRole | null;
  isActive: boolean;
  isLoading: boolean;
  isRecoveryMode: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured());
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false);

  const loadProfileAndRoles = useCallback(async (userId: string) => {
    const supabase = getSupabaseBrowserClient();
    const [profileRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);

    if (profileRes.error || !profileRes.data) {
      setProfile(null);
      setRoles([]);
      return;
    }

    setProfile(profileRes.data);
    setRoles((rolesRes.data ?? []).map((row) => row.role));
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user?.id || !isSupabaseConfigured()) return;
    await loadProfileAndRoles(session.user.id);
  }, [session, loadProfileAndRoles]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    let mounted = true;
    const supabase = getSupabaseBrowserClient();

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        if (data.session?.user?.id) {
          await loadProfileAndRoles(data.session.user.id);
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);

        if (event === "PASSWORD_RECOVERY") {
          setIsRecoveryMode(true);
        } else if (event === "SIGNED_OUT") {
          setIsRecoveryMode(false);
          setProfile(null);
          setRoles([]);
          queryClient.clear();
          return;
        }

        if (nextSession?.user?.id) {
          await loadProfileAndRoles(nextSession.user.id);
        } else {
          setProfile(null);
          setRoles([]);
        }
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfileAndRoles, queryClient]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured()) {
      return { error: "Authentication service is not configured." };
    }

    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { error: error.message };
    }

    if (data.user) {
      const [profileRes, rolesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("is_active")
          .eq("id", data.user.id)
          .maybeSingle(),
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", data.user.id),
      ]);

      const active = profileRes.data?.is_active ?? false;
      const userRoles = (rolesRes.data ?? []).map((row) => row.role);

      if (!active) {
        await supabase.auth.signOut();
        queryClient.clear();
        return {
          error:
            "This account has been deactivated. Please contact Health Max administration.",
        };
      }

      if (!userRoles.includes("admin")) {
        await supabase.auth.signOut();
        queryClient.clear();
        return {
          error:
            "Access restricted. Only authorized administrators may sign in.",
        };
      }
    }

    return { error: null };
  }, [queryClient]);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setRoles([]);
    setIsRecoveryMode(false);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => {
    const primaryRole = pickPrimaryRole(roles);
    return {
      session,
      user: session?.user ?? null,
      profile,
      roles,
      primaryRole,
      isActive: profile?.is_active ?? false,
      isLoading,
      isRecoveryMode,
      signIn,
      signOut,
      refreshProfile,
    };
  }, [session, profile, roles, isLoading, isRecoveryMode, signIn, signOut, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}
