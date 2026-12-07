import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  FingerprintSupportStatus,
  IBiometricGateway,
  StoredBiometricCredentials,
} from "../../domain/repositories/IBiometricGateway";

const BIOMETRIC_VAULT_KEY = "rotasync_fingerprint_vault_v1";

/**
 * Implementação restrita exclusivamente à impressão digital (SPEC 2 e 4.1):
 * Verifica explicitamente AuthenticationType.FINGERPRINT, recusando aparelhos
 * que possuam apenas reconhecimento facial.
 */
export class ExpoBiometricGateway implements IBiometricGateway {
  async checkFingerprintSupport(): Promise<FingerprintSupportStatus> {
    if (Platform.OS === "web") {
      return {
        isSupported: false,
        isEnrolled: false,
        reason: "Leitor de impressão digital disponível apenas no aplicativo Android/iOS.",
      };
    }

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        return {
          isSupported: false,
          isEnrolled: false,
          reason: "Este celular não possui sensor biométrico.",
        };
      }

      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      const supportsFingerprint = types.includes(
        LocalAuthentication.AuthenticationType.FINGERPRINT
      );

      if (!supportsFingerprint) {
        return {
          isSupported: false,
          isEnrolled: false,
          reason:
            "Este aplicativo utiliza exclusivamente impressão digital (reconhecimento facial desativado).",
        };
      }

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        return {
          isSupported: true,
          isEnrolled: false,
          reason:
            "Nenhuma impressão digital cadastrada no sistema do celular. Cadastre nas Configurações do aparelho.",
        };
      }

      return { isSupported: true, isEnrolled: true };
    } catch {
      return {
        isSupported: false,
        isEnrolled: false,
        reason: "Não foi possível verificar o leitor de impressão digital.",
      };
    }
  }

  async authenticateWithFingerprint(
    promptMessage = "Toque no sensor de digital para entrar"
  ): Promise<boolean> {
    const support = await this.checkFingerprintSupport();
    if (!support.isSupported || !support.isEnrolled) {
      return false;
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: "Usar Senha",
      disableDeviceFallback: true,
      biometricsSecurityLevel: "strong",
    });

    return result.success;
  }

  async saveCredentials(credentials: StoredBiometricCredentials): Promise<void> {
    await SecureStore.setItemAsync(BIOMETRIC_VAULT_KEY, JSON.stringify(credentials));
  }

  async getCredentials(): Promise<StoredBiometricCredentials | null> {
    const raw = await SecureStore.getItemAsync(BIOMETRIC_VAULT_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as StoredBiometricCredentials;
      if (parsed.identifier && parsed.password && parsed.courierId) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  async clearCredentials(): Promise<void> {
    await SecureStore.deleteItemAsync(BIOMETRIC_VAULT_KEY);
  }
}
