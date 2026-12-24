import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { makeAppContainer } from "../../application/factories/makeAppUseCases";
import {
  RegisterCompanyAdminCommand,
  RegisterCourierRequestCommand,
} from "../../application/use-cases/AuthUseCases";
import { Company } from "../../domain/entities/Company";
import {
  GpsAppPreference,
  ThemeMode,
  UserAccount,
} from "../../domain/entities/UserAccount";
import { LgpdPersonalDataExport } from "../../domain/repositories/IAuthGateway";
import { FingerprintSupportStatus } from "../../domain/repositories/IBiometricGateway";
import { useAppTheme } from "./ThemeContext";

export interface AuthContextData {
  courier: UserAccount | null;
  company: Company | null;
  isLoadingSession: boolean;
  fingerprintSupport: FingerprintSupportStatus;
  hasSavedFingerprintVault: boolean;
  savedFingerprintUsername: string | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  registerCompanyAdmin: (cmd: RegisterCompanyAdminCommand) => Promise<void>;
  registerCourierRequest: (cmd: RegisterCourierRequestCommand) => Promise<void>;
  signInWithFingerprint: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  exportPersonalData: () => Promise<LgpdPersonalDataExport>;
  refreshSessionAndCompany: () => Promise<void>;
  updateTheme: (theme: ThemeMode) => Promise<void>;
  updatePreferredGps: (gps: GpsAppPreference) => Promise<void>;
  toggleFingerprint: (enable: boolean, currentPassword?: string) => Promise<void>;
  refreshFingerprintStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const container = useMemo(() => makeAppContainer(), []);
  const { setThemeMode } = useAppTheme();

  const [courier, setCourier] = useState<UserAccount | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [fingerprintSupport, setFingerprintSupport] = useState<FingerprintSupportStatus>({
    isSupported: false,
    isEnrolled: false,
  });
  const [hasSavedFingerprintVault, setHasSavedFingerprintVault] = useState(false);
  const [savedFingerprintUsername, setSavedFingerprintUsername] = useState<string | null>(null);

  const loadCompanyForUser = useCallback(
    async (user: UserAccount | null) => {
      if (!user?.companyId) {
        setCompany(null);
        return;
      }
      const loaded = await container.gateways.companyRepository.getCompanyById(
        user.companyId
      );
      setCompany(loaded);
    },
    [container]
  );

  const refreshFingerprintStatus = useCallback(async () => {
    const [support, stored] = await Promise.all([
      container.gateways.biometricGateway.checkFingerprintSupport(),
      container.gateways.biometricGateway.getCredentials(),
    ]);
    setFingerprintSupport(support);
    setHasSavedFingerprintVault(Boolean(stored));
    setSavedFingerprintUsername(stored?.username ?? null);
  }, [container]);

  const refreshSessionAndCompany = useCallback(async () => {
    const current = await container.gateways.authGateway.getCurrentCourier();
    setCourier(current);
    await loadCompanyForUser(current);
    if (current) {
      await setThemeMode(current.themePreference);
    }
  }, [container, loadCompanyForUser, setThemeMode]);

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
          await loadCompanyForUser(current);
          await setThemeMode(current.themePreference);
        }
      } catch {
        // Inicia deslogado com segurança
      } finally {
        if (active) setIsLoadingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [container, loadCompanyForUser, setThemeMode]);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const logged = await container.authUseCases.loginCourier.execute({
        identifier,
        password,
      });
      setCourier(logged);
      await loadCompanyForUser(logged);
      await setThemeMode(logged.themePreference);
      await refreshFingerprintStatus();
    },
    [container, loadCompanyForUser, setThemeMode, refreshFingerprintStatus]
  );

  const registerCompanyAdmin = useCallback(
    async (cmd: RegisterCompanyAdminCommand) => {
      const { user, company: createdCompany } =
        await container.authUseCases.registerCompanyAdmin.execute(cmd);
      setCourier(user);
      setCompany(createdCompany);
      await setThemeMode(user.themePreference);
      await refreshFingerprintStatus();
    },
    [container, setThemeMode, refreshFingerprintStatus]
  );

  const registerCourierRequest = useCallback(
    async (cmd: RegisterCourierRequestCommand) => {
      const { user, company: linkedCompany } =
        await container.authUseCases.registerCourierRequest.execute(cmd);
      setCourier(user);
      setCompany(linkedCompany);
      await setThemeMode(user.themePreference);
      await refreshFingerprintStatus();
    },
    [container, setThemeMode, refreshFingerprintStatus]
  );

  const signInWithFingerprint = useCallback(async () => {
    const logged = await container.authUseCases.loginWithFingerprint.execute();
    setCourier(logged);
    await loadCompanyForUser(logged);
    await setThemeMode(logged.themePreference);
  }, [container, loadCompanyForUser, setThemeMode]);

  const signOut = useCallback(async () => {
    await container.authUseCases.logoutCourier.execute(courier?.id);
    setCourier(null);
    setCompany(null);
    await refreshFingerprintStatus();
  }, [container, courier, refreshFingerprintStatus]);

  const deleteAccount = useCallback(async () => {
    if (!courier) return;
    await container.authUseCases.deleteAccount.execute(courier.id);
    setCourier(null);
    setCompany(null);
    await refreshFingerprintStatus();
  }, [container, courier, refreshFingerprintStatus]);

  const exportPersonalData = useCallback(async () => {
    if (!courier) throw new Error("Sessão não encontrada.");
    return container.authUseCases.exportPersonalData.execute(courier.id);
  }, [container, courier]);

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
      company,
      isLoadingSession,
      fingerprintSupport,
      hasSavedFingerprintVault,
      savedFingerprintUsername,
      signIn,
      registerCompanyAdmin,
      registerCourierRequest,
      signInWithFingerprint,
      signOut,
      deleteAccount,
      exportPersonalData,
      refreshSessionAndCompany,
      updateTheme,
      updatePreferredGps,
      toggleFingerprint,
      refreshFingerprintStatus,
    }),
    [
      courier,
      company,
      isLoadingSession,
      fingerprintSupport,
      hasSavedFingerprintVault,
      savedFingerprintUsername,
      signIn,
      registerCompanyAdmin,
      registerCourierRequest,
      signInWithFingerprint,
      signOut,
      deleteAccount,
      exportPersonalData,
      refreshSessionAndCompany,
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
