import * as LocalAuthentication from "expo-local-authentication";
import { ExpoBiometricGateway } from "../ExpoBiometricGateway";
import {
  buildNavigationUrls,
  ExpoNavigationLinkerGateway,
} from "../ExpoNavigationLinkerGateway";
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

  it("opens Google Maps directly in MOTORCYCLE mode on Android (mode=l) and two-wheeler on universal fallback", async () => {
    const coords = Coordinates.create(-21.5516, -45.4308);
    const openUrl = jest.fn().mockResolvedValue(undefined);
    const androidLinker = new ExpoNavigationLinkerGateway("android", openUrl);

    const res = await androidLinker.openTurnByTurnNavigation({
      app: "google_maps",
      addressQuery: "Rua Noruega, 310, Varginha - MG",
      coordinates: coords,
    });

    expect(res.usedWebFallback).toBe(false);
    expect(openUrl).toHaveBeenCalledWith(
      "google.navigation:q=-21.5516,-45.4308&mode=l"
    );

    // Fallback caso o app nativo não esteja instalado
    const fallbackOpen = jest
      .fn()
      .mockRejectedValueOnce(new Error("No activity"))
      .mockResolvedValueOnce(undefined);
    const fallbackLinker = new ExpoNavigationLinkerGateway("android", fallbackOpen);
    const fallbackRes = await fallbackLinker.openTurnByTurnNavigation({
      app: "google_maps",
      addressQuery: "Rua Noruega, 310, Varginha - MG",
      coordinates: coords,
    });

    expect(fallbackRes.usedWebFallback).toBe(true);
    expect(fallbackOpen).toHaveBeenLastCalledWith(
      expect.stringContaining("travelmode=two-wheeler&dir_action=navigate")
    );

    // iOS usa link universal com travelmode=two-wheeler
    const iosUrls = buildNavigationUrls(
      "google_maps",
      "ios",
      coords,
      "Rua Noruega, 310, Varginha - MG"
    );
    expect(iosUrls.universal).toContain("travelmode=two-wheeler");
  });

  it("opens native Waze deep link when installed and falls back to HTTPS when not installed", async () => {
    const coords = Coordinates.create(-21.5516, -45.4308);
    const openUrl = jest.fn().mockResolvedValueOnce(undefined);
    const linker = new ExpoNavigationLinkerGateway("android", openUrl);

    const nativeRes = await linker.openTurnByTurnNavigation({
      app: "waze",
      addressQuery: "Rua Noruega, 310, Varginha - MG",
      coordinates: coords,
    });
    expect(nativeRes.usedWebFallback).toBe(false);
    expect(openUrl).toHaveBeenCalledWith(
      "waze://?ll=-21.5516,-45.4308&navigate=yes"
    );

    // Waze não instalado -> cai no link universal
    const fallbackOpen = jest
      .fn()
      .mockRejectedValueOnce(new Error("Waze not installed"))
      .mockResolvedValueOnce(undefined);
    const fallbackLinker = new ExpoNavigationLinkerGateway("android", fallbackOpen);
    const fallbackRes = await fallbackLinker.openTurnByTurnNavigation({
      app: "waze",
      addressQuery: "Rua Noruega, 310, Varginha - MG",
      coordinates: null,
    });
    expect(fallbackRes.usedWebFallback).toBe(true);
    expect(fallbackOpen).toHaveBeenLastCalledWith(
      expect.stringContaining("https://waze.com/ul?q=")
    );
  });
});
