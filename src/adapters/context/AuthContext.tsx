import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { makeAppContainer } from "../../application/factories/makeAppUseCases";
import { Courier, GpsAppPreference, ThemeMode } from "../../domain/entities/Courier";
import { FingerprintSupportStatus } from "../../domain/repositories/IBiometricGateway";
import { useAppTheme } from "./ThemeContext";

export interface AuthContextData {
  courier: Courier | null;
  isLoadingSession: boolean;
  fingerprintSupport: FingerprintSupportStatus;
  hasSavedFingerprintVault: boolean;
  savedFingerprintUsername: string | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (username: string, email: string, password: string) => Promise<void>;
  signInWithFingerprint: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateTheme: (theme: ThemeMode) => Promise<void>;
  updatePreferredGps: (gps: GpsAppPreference) => Promise<void>;
  toggleFingerprint: (enable: boolean, currentPassword?: string) => Promise<void>;
  refreshFingerprintStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const container = useMemo(() => makeAppContainer(), []);
  const { setThemeMode } = useAppTheme();

  const [courier, setCourier] = useState<Courier | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [fingerprintSupport, setFingerprintSupport] = useState<FingerprintSupportStatus>({
    isSupported: false,
    isEnrolled: false,
  });
  const [hasSavedFingerprintVault, setHasSavedFingerprintVault] = useState(false);
  const [savedFingerprintUsername, setSavedFingerprintUsername] = useState<string | null>(null);

  const refreshFingerprintStatus = useCallback(async () => {
    const [support, stored] = await Promise.all([
      container.gateways.biometricGateway.checkFingerprintSupport(),
      container.gateways.biometricGateway.getCredentials(),
    ]);
    setFingerprintSupport(support);
    setHasSavedFingerprintVault(Boolean(stored));
    setSavedFingerprintUsername(stored?.username ?? null);
  }, [container]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [current, support, stored] = await Promise.all([
          container.gateways.authGateway.getCurrentCourier(),
          container.gateways.biometricGateway.checkFingerprintSupport(),
          container.gateways.biometricGateway.getCredentials(),
        ]);
        if (!active) return;
        setFingerprintSupport(support);
        setHasSavedFingerprintVault(Boolean(stored));
        setSavedFingerprintUsername(stored?.username ?? null);

        if (current) {
          setCourier(current);
          await setThemeMode(current.themePreference);
        }
      } catch {
        // Inicia deslogado de forma segura
      } finally {
        if (active) setIsLoadingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [container, setThemeMode]);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const logged = await container.authUseCases.loginCourier.execute({
        identifier,
        password,
      });
      setCourier(logged);
      await setThemeMode(logged.themePreference);
      await refreshFingerprintStatus();
    },
    [container, setThemeMode, refreshFingerprintStatus]
  );

  const signUp = useCallback(
    async (username: string, email: string, password: string) => {
      const registered = await container.authUseCases.registerCourier.execute({
        username,
        email,
        password,
      });
      setCourier(registered);
      await setThemeMode(registered.themePreference);
      await refreshFingerprintStatus();
    },
    [container, setThemeMode, refreshFingerprintStatus]
  );

  const signInWithFingerprint = useCallback(async () => {
    const logged = await container.authUseCases.loginWithFingerprint.execute();
    setCourier(logged);
    await setThemeMode(logged.themePreference);
  }, [container, setThemeMode]);

  const signOut = useCallback(async () => {
    await container.authUseCases.logoutCourier.execute();
    setCourier(null);
    await refreshFingerprintStatus();
  }, [container, refreshFingerprintStatus]);

  const deleteAccount = useCallback(async () => {
    if (!courier) return;
    await container.authUseCases.deleteAccount.execute(courier.id);
    setCourier(null);
    await refreshFingerprintStatus();
  }, [container, courier, refreshFingerprintStatus]);

  const updateTheme = useCallback(
    async (theme: ThemeMode) => {
      await setThemeMode(theme);
      if (courier) {
        const updated = await container.authUseCases.updatePreferences.execute({
          courierId: courier.id,
          themePreference: theme,
        });
        setCourier(updated);
      }
    },
    [container, courier, setThemeMode]
  );

  const updatePreferredGps = useCallback(
    async (gps: GpsAppPreference) => {
      if (!courier) return;
      const updated = await container.authUseCases.updatePreferences.execute({
        courierId: courier.id,
        preferredGps: gps,
      });
      setCourier(updated);
    },
    [container, courier]
  );

  const toggleFingerprint = useCallback(
    async (enable: boolean, currentPassword?: string) => {
      if (!courier) return;
      const updated = await container.authUseCases.toggleFingerprintLogin.execute({
        courierId: courier.id,
        enable,
        identifierForStorage: courier.email.value,
        passwordForStorage: currentPassword,
      });
      setCourier(updated);
      await refreshFingerprintStatus();
    },
    [container, courier, refreshFingerprintStatus]
  );

  const value = useMemo<AuthContextData>(
    () => ({
      courier,
      isLoadingSession,
      fingerprintSupport,
      hasSavedFingerprintVault,
      savedFingerprintUsername,
      signIn,
      signUp,
      signInWithFingerprint,
      signOut,
      deleteAccount,
      updateTheme,
      updatePreferredGps,
      toggleFingerprint,
      refreshFingerprintStatus,
    }),
    [
      courier,
      isLoadingSession,
      fingerprintSupport,
      hasSavedFingerprintVault,
      savedFingerprintUsername,
      signIn,
      signUp,
      signInWithFingerprint,
      signOut,
      deleteAccount,
      updateTheme,
      updatePreferredGps,
      toggleFingerprint,
      refreshFingerprintStatus,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextData {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de um AuthProvider.");
  }
  return ctx;
}
