import * as LocalAuthentication from "expo-local-authentication";
import * as Linking from "expo-linking";
import { ExpoBiometricGateway } from "../ExpoBiometricGateway";
import { ExpoNavigationLinkerGateway } from "../ExpoNavigationLinkerGateway";
import { Coordinates } from "../../../domain/value-objects/Coordinates";

jest.mock("expo-local-authentication", () => ({
  AuthenticationType: {
    FINGERPRINT: 1,
    FACIAL_RECOGNITION: 2,
    IRIS: 3,
  },
  hasHardwareAsync: jest.fn(),
  supportedAuthenticationTypesAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

jest.mock("expo-secure-store", () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock("expo-linking", () => ({
  canOpenURL: jest.fn(),
  openURL: jest.fn(),
}));

describe("Expo Device Gateways (Adapters Border Tests)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects devices that ONLY have Facial Recognition (fingerprint-exclusive rule SPEC 4.1)", async () => {
    (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(true);
    (LocalAuthentication.supportedAuthenticationTypesAsync as jest.Mock).mockResolvedValue([
      LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
    ]);
    (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(true);

    const gateway = new ExpoBiometricGateway();
    const status = await gateway.checkFingerprintSupport();

    expect(status.isSupported).toBe(false);
    expect(status.reason).toContain("exclusivamente impressão digital");
  });

  it("accepts devices with enrolled Fingerprint sensor", async () => {
    (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(true);
    (LocalAuthentication.supportedAuthenticationTypesAsync as jest.Mock).mockResolvedValue([
      LocalAuthentication.AuthenticationType.FINGERPRINT,
    ]);
    (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(true);

    const gateway = new ExpoBiometricGateway();
    const status = await gateway.checkFingerprintSupport();

    expect(status.isSupported).toBe(true);
    expect(status.isEnrolled).toBe(true);
  });

  it("opens native Waze deep link when installed and falls back to HTTPS when not installed", async () => {
    const linker = new ExpoNavigationLinkerGateway();
    const coords = Coordinates.create(-21.5516, -45.4308);

    // 1. Waze instalado
    (Linking.canOpenURL as jest.Mock).mockResolvedValueOnce(true);
    const nativeRes = await linker.openTurnByTurnNavigation({
      app: "waze",
      addressQuery: "Rua Noruega, 310, Varginha - MG",
      coordinates: coords,
    });
    expect(nativeRes.usedWebFallback).toBe(false);
    expect(Linking.openURL).toHaveBeenCalledWith(
      "waze://?ll=-21.5516,-45.4308&navigate=yes"
    );

    // 2. Waze não instalado -> abre link universal sem travar!
    (Linking.canOpenURL as jest.Mock).mockResolvedValueOnce(false);
    const fallbackRes = await linker.openTurnByTurnNavigation({
      app: "waze",
      addressQuery: "Rua Noruega, 310, Varginha - MG",
      coordinates: null,
    });
    expect(fallbackRes.usedWebFallback).toBe(true);
    expect(Linking.openURL).toHaveBeenLastCalledWith(
      expect.stringContaining("https://waze.com/ul?q=")
    );
  });
});
