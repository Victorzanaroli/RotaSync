import { Courier } from "../../domain/entities/Courier";
import { DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { DeliveryStop } from "../../domain/entities/DeliveryStop";
import {
  IAuthGateway,
  SignInInput,
  SignUpInput,
  UpdateCourierPreferencesInput,
} from "../../domain/repositories/IAuthGateway";
import {
  FingerprintSupportStatus,
  IBiometricGateway,
  StoredBiometricCredentials,
} from "../../domain/repositories/IBiometricGateway";
import { IDeliveryBatchRepository } from "../../domain/repositories/IDeliveryBatchRepository";
import {
  DirectLegResult,
  IGeocodingGateway,
  IRouteOptimizerGateway,
  OptimizedRouteResult,
  RouteStopPoint,
} from "../../domain/repositories/IRoutingGateways";
import {
  IReceiptOcrGateway,
  OcrExtractionResult,
} from "../../domain/repositories/IReceiptOcrGateway";
import {
  INavigationLinkerGateway,
  INotificationGateway,
  OpenExternalGpsParams,
} from "../../domain/repositories/IDeviceGateways";
import { RouteFallbackOptimizer } from "../../domain/services/RouteFallbackOptimizer";
import { ThermalReceiptParser } from "../../domain/services/ThermalReceiptParser";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { Email } from "../../domain/value-objects/Email";

export class FakeAuthGateway implements IAuthGateway {
  private users = new Map<string, { courier: Courier; password: string }>();
  private currentId: string | null = null;

  async signUp(input: SignUpInput): Promise<Courier> {
    if (input.password.length < 6) {
      throw new Error("A senha deve ter pelo menos 6 caracteres.");
    }
    const email = Email.create(input.email);
    for (const entry of this.users.values()) {
      if (
        entry.courier.email.equals(email) ||
        entry.courier.username.toLowerCase() === input.username.trim().toLowerCase()
      ) {
        throw new Error("Já existe um entregador com este e-mail ou nome de usuário.");
      }
    }
    const courier = Courier.create({
      id: `courier-${this.users.size + 1}`,
      username: input.username,
      email,
    });
    this.users.set(courier.id, { courier, password: input.password });
    this.currentId = courier.id;
    return courier;
  }

  async signIn(input: SignInInput): Promise<Courier> {
    const cleanId = input.identifier.trim().toLowerCase();
    for (const entry of this.users.values()) {
      const matchesEmail = entry.courier.email.value === cleanId;
      const matchesUser = entry.courier.username.toLowerCase() === cleanId;
      if ((matchesEmail || matchesUser) && entry.password === input.password) {
        this.currentId = entry.courier.id;
        return entry.courier;
      }
    }
    throw new Error("Credenciais inválidas. Confira usuário/e-mail e senha.");
  }

  async signOut(): Promise<void> {
    this.currentId = null;
  }

  async getCurrentCourier(): Promise<Courier | null> {
    if (!this.currentId) return null;
    return this.users.get(this.currentId)?.courier ?? null;
  }

  async updatePreferences(input: UpdateCourierPreferencesInput): Promise<Courier> {
    const entry = this.users.get(input.courierId);
    if (!entry) throw new Error("Entregador não encontrado.");
    if (input.themePreference) entry.courier.setThemePreference(input.themePreference);
    if (input.preferredGps) entry.courier.setPreferredGps(input.preferredGps);
    if (input.biometricEnabled !== undefined) {
      entry.courier.setBiometricEnabled(input.biometricEnabled);
    }
    return entry.courier;
  }

  async deleteAccount(courierId: string): Promise<void> {
    this.users.delete(courierId);
    if (this.currentId === courierId) {
      this.currentId = null;
    }
  }
}

export class FakeBiometricGateway implements IBiometricGateway {
  public support: FingerprintSupportStatus = { isSupported: true, isEnrolled: true };
  public shouldAuthSucceed = true;
  private stored: StoredBiometricCredentials | null = null;

  async checkFingerprintSupport(): Promise<FingerprintSupportStatus> {
    return this.support;
  }

  async authenticateWithFingerprint(): Promise<boolean> {
    return this.support.isSupported && this.support.isEnrolled && this.shouldAuthSucceed;
  }

  async saveCredentials(credentials: StoredBiometricCredentials): Promise<void> {
    this.stored = credentials;
  }

  async getCredentials(): Promise<StoredBiometricCredentials | null> {
    return this.stored;
  }

  async clearCredentials(): Promise<void> {
    this.stored = null;
  }
}

export class FakeDeliveryBatchRepository implements IDeliveryBatchRepository {
  private batches = new Map<string, DeliveryBatch>();

  async getActiveBatch(courierId: string): Promise<DeliveryBatch | null> {
    for (const batch of this.batches.values()) {
      if (batch.courierId === courierId && batch.status !== "COMPLETED") {
        return batch;
      }
    }
    return null;
  }

  async saveBatch(batch: DeliveryBatch): Promise<void> {
    this.batches.set(batch.id, batch);
  }

  async getRecentCompletedBatches(courierId: string, limit = 10): Promise<DeliveryBatch[]> {
    return [...this.batches.values()]
      .filter((b) => b.courierId === courierId && b.status === "COMPLETED")
      .slice(0, limit);
  }

  async deleteBatch(batchId: string): Promise<void> {
    this.batches.delete(batchId);
  }
}

export class FakeGeocodingGateway implements IGeocodingGateway {
  public failAll = false;
  public customCoords = new Map<string, Coordinates>();

  async geocode(address: DeliveryAddress): Promise<Coordinates | null> {
    if (this.failAll) return null;
    for (const [key, coords] of this.customCoords.entries()) {
      if (address.raw.toLowerCase().includes(key.toLowerCase())) {
        return coords;
      }
    }
    return Coordinates.create(-21.555, -45.435);
  }
}

export class FakeRouteOptimizerGateway implements IRouteOptimizerGateway {
  async optimizeRoundTrip(
    storeOrigin: Coordinates,
    stops: RouteStopPoint[]
  ): Promise<OptimizedRouteResult> {
    const orderedStopIds = RouteFallbackOptimizer.optimizeOrder(storeOrigin, stops);
    const polyline: [number, number][] = [storeOrigin.toTuple()];
    for (const id of orderedStopIds) {
      const s = stops.find((p) => p.id === id);
      if (s?.coordinates) polyline.push(s.coordinates.toTuple());
    }
    polyline.push(storeOrigin.toTuple());
    return {
      orderedStopIds,
      polyline,
      totalDistanceKm: 5.4,
      totalDurationMinutes: 14,
      usedFallback: false,
    };
  }

  async calculateRouteThroughRemainingStops(
    currentPosition: Coordinates,
    remainingTargets: Coordinates[]
  ): Promise<DirectLegResult> {
    return {
      polyline: [currentPosition.toTuple(), ...remainingTargets.map((c) => c.toTuple())],
      distanceKm: 2.8,
      durationMinutes: 7,
    };
  }
}

export class FakeReceiptOcrGateway implements IReceiptOcrGateway {
  public mockText = `
    DIVINO SABOR
    PEDIDO #701
    Cliente: Carlos Eduardo
    End: Rua Delfim Moreira, 310 - Centro
    1x Pizza Grande Portuguesa
    1x Coca-Cola 2L
    PAGAMENTO: PAGO ONLINE
  `;
  public shouldFail = false;

  async extractReceiptFromImage(_imageUri: string): Promise<OcrExtractionResult> {
    if (this.shouldFail) {
      throw new Error("Não foi possível ler a imagem da notinha.");
    }
    return {
      parsed: ThermalReceiptParser.parse(this.mockText),
      rawText: this.mockText,
      provider: "gemini",
      confidence: "high",
    };
  }
}

export class FakeNavigationLinkerGateway implements INavigationLinkerGateway {
  public openedCalls: OpenExternalGpsParams[] = [];

  async openTurnByTurnNavigation(params: OpenExternalGpsParams) {
    this.openedCalls.push(params);
    return { openedApp: params.app, usedWebFallback: false };
  }
}

export class FakeNotificationGateway implements INotificationGateway {
  public activeSummaries: { progressLabel: string; stop: DeliveryStop }[] = [];
  public dismissedCount = 0;

  async showActiveDeliverySummary(params: {
    progressLabel: string;
    stop: DeliveryStop;
  }): Promise<void> {
    this.activeSummaries.push(params);
  }

  async dismissActiveDeliverySummary(): Promise<void> {
    this.dismissedCount += 1;
  }
}
