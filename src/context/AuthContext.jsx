import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const userIdRef = useRef(null);
  const authEventSeenRef = useRef(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      // Supabase can emit a newer auth event while getSession() is still in
      // flight (notably when a suspended tab resumes and refreshes its token).
      // Do not let that older snapshot replace the event's current session.
      if (authEventSeenRef.current) return;
      const nextSession = data.session || null;
      userIdRef.current = nextSession?.user?.id || null;
      setSession(nextSession);
      setProfileLoading(Boolean(userIdRef.current));
      setAuthLoading(false);
      if (error) setProfileError(error);
    }).catch((error) => {
      if (!active) return;
      setProfileError(error);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      authEventSeenRef.current = true;
      const nextUserId = nextSession?.user?.id || null;
      const userChanged = nextUserId !== userIdRef.current;
      userIdRef.current = nextUserId;
      setSession(nextSession);
      if (userChanged) {
        setProfile(null);
        setProfileError(null);
        setProfileLoading(Boolean(nextUserId));
      }
      setAuthLoading(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user?.id) {
      setProfile(null);
      setProfileLoading(false);
      return undefined;
    }
    let active = true;
    setProfileLoading(true);
    setProfileError(null);
    supabase.from('business_profiles').select('profile, completed').eq('user_id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setProfileError(error);
        setProfile(data?.profile ? { ...data.profile, setupComplete: Boolean(data.completed) } : null);
        setProfileLoading(false);
      }).catch((error) => {
        if (!active) return;
        setProfileError(error);
        setProfileLoading(false);
      });
    return () => { active = false; };
  }, [session?.user?.id]);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Sign-in is not configured for this deployment.');
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw error;
    userIdRef.current = data.session?.user?.id || null;
    setProfile(null);
    setProfileError(null);
    setProfileLoading(Boolean(userIdRef.current));
    setSession(data.session);
    return data;
  }, []);

  const signUp = useCallback(async ({ email, password, fullName }) => {
    if (!supabase) throw new Error('Account registration is not configured for this deployment.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/login` },
    });
    if (error) throw error;
    if (data.session) {
      userIdRef.current = data.session.user.id;
      setProfile(null);
      setProfileError(null);
      setProfileLoading(true);
      setSession(data.session);
    }
    return data;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) throw new Error('Google sign-in is not configured for this deployment.');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/login` },
    });
    if (error) throw error;
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    if (!supabase) throw new Error('Password reset is not configured for this deployment.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/login?reset=1`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    if (!supabase) throw new Error('Password changes are not configured for this deployment.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const saveBusinessProfile = useCallback(async (nextProfile) => {
    if (!supabase || !session?.user?.id) throw new Error('Sign in before saving a business profile.');
    const { error } = await supabase.from('business_profiles').upsert({
      user_id: session.user.id,
      profile: nextProfile,
      completed: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) throw error;
    setProfile({ ...nextProfile, setupComplete: true });
    return nextProfile;
  }, [session?.user?.id]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    userIdRef.current = null;
    setSession(null);
    setProfile(null);
    setProfileLoading(false);
  }, []);

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    session,
    user: session?.user || null,
    authLoading,
    profile,
    profileLoading,
    profileError,
    signIn,
    signUp,
    signInWithGoogle,
    requestPasswordReset,
    updatePassword,
    saveBusinessProfile,
    signOut,
  }), [session, authLoading, profile, profileLoading, profileError, signIn, signUp, signInWithGoogle, requestPasswordReset, updatePassword, saveBusinessProfile, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

