export interface StoredBiometricCredentials {
  identifier: string;
  password: string;
  courierId: string;
  username: string;
}

export interface FingerprintSupportStatus {
  isSupported: boolean; // Exclusivo para leitor de impressão digital (SPEC 4.1)
  isEnrolled: boolean;
  reason?: string;
}

export interface IBiometricGateway {
  checkFingerprintSupport(): Promise<FingerprintSupportStatus>;
  authenticateWithFingerprint(promptMessage?: string): Promise<boolean>;
  saveCredentials(credentials: StoredBiometricCredentials): Promise<void>;
  getCredentials(): Promise<StoredBiometricCredentials | null>;
  clearCredentials(): Promise<void>;
}
