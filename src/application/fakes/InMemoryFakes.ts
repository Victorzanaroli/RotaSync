import { Company } from "../../domain/entities/Company";
import {
  CourierLiveStatus,
  CourierMetricsSummary,
} from "../../domain/entities/CourierTelemetry";
import { DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { DeliveryStop } from "../../domain/entities/DeliveryStop";
import { AccountStatus, UserAccount } from "../../domain/entities/UserAccount";
import {
  AdminCreateCourierInput,
  IAuthGateway,
  LgpdPersonalDataExport,
  RegisterCompanyAdminInput,
  RegisterCourierRequestInput,
  SignInInput,
  UpdateCourierPreferencesInput,
} from "../../domain/repositories/IAuthGateway";
import {
  FingerprintSupportStatus,
  IBiometricGateway,
  StoredBiometricCredentials,
} from "../../domain/repositories/IBiometricGateway";
import { ICompanyRepository } from "../../domain/repositories/ICompanyRepository";
import { IDeliveryBatchRepository } from "../../domain/repositories/IDeliveryBatchRepository";
import {
  INavigationLinkerGateway,
  INotificationGateway,
  OpenExternalGpsParams,
} from "../../domain/repositories/IDeviceGateways";
import {
  IReceiptOcrGateway,
  OcrExtractionResult,
} from "../../domain/repositories/IReceiptOcrGateway";
import {
  DirectLegResult,
  IGeocodingGateway,
  IRouteOptimizerGateway,
  OptimizedRouteResult,
  RouteStopPoint,
} from "../../domain/repositories/IRoutingGateways";
import { ITelemetryRepository } from "../../domain/repositories/ITelemetryRepository";
import { RouteFallbackOptimizer } from "../../domain/services/RouteFallbackOptimizer";
import { ThermalReceiptParser } from "../../domain/services/ThermalReceiptParser";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { Email } from "../../domain/value-objects/Email";

export class FakeMultiTenantStore {
  public companies = new Map<string, Company>();
  public users = new Map<string, { user: UserAccount; password: string }>();
  public currentUserId: string | null = null;
}

export class FakeAuthGateway implements IAuthGateway {
  constructor(private readonly store = new FakeMultiTenantStore()) {}

  async registerCompanyAdmin(
    input: RegisterCompanyAdminInput
  ): Promise<{ user: UserAccount; company: Company }> {
    const email = Email.create(input.email);
    const companyId = `company-${this.store.companies.size + 1}`;
    const company = Company.create({
      id: companyId,
      name: input.companyName,
      businessType: input.businessType,
      inviteCode: Company.generateInviteCode(input.companyName),
      baseAddress: DeliveryAddress.create(input.baseAddressRaw, "", {
        city: input.defaultCity,
        state: input.defaultState,
      }),
      baseCoordinates: input.baseCoordinates,
      defaultCity: input.defaultCity,
      defaultState: input.defaultState,
    });
    this.store.companies.set(company.id, company);

    const user = UserAccount.create({
      id: `admin-${this.store.users.size + 1}`,
      companyId: company.id,
      username: input.username,
      email,
      role: "ADMIN",
      status: "APPROVED",
      lgpdAcceptedAt: new Date().toISOString(),
    });
    this.store.users.set(user.id, { user, password: input.password });
    this.store.currentUserId = user.id;

    return { user, company };
  }

  async registerCourierRequest(
    input: RegisterCourierRequestInput
  ): Promise<{ user: UserAccount; company: Company }> {
    const code = input.companyInviteCode.trim().toUpperCase();
    const company = [...this.store.companies.values()].find(
      (c) => c.inviteCode.toUpperCase() === code
    );
    if (!company) {
      throw new Error("Código de empresa não encontrado.");
    }

    const email = Email.create(input.email);
    const user = UserAccount.create({
      id: `courier-${this.store.users.size + 1}`,
      companyId: company.id,
      username: input.username,
      email,
      role: "COURIER",
      status: "PENDING_APPROVAL",
      lgpdAcceptedAt: new Date().toISOString(),
    });
    this.store.users.set(user.id, { user, password: input.password });
    this.store.currentUserId = user.id;

    return { user, company };
  }

  async adminCreateCourier(input: AdminCreateCourierInput): Promise<UserAccount> {
    const email = Email.create(input.email);
    const user = UserAccount.create({
      id: `courier-${this.store.users.size + 1}`,
      companyId: input.companyId,
      username: input.username,
      email,
      role: "COURIER",
      status: "APPROVED",
      lgpdAcceptedAt: new Date().toISOString(),
    });
    this.store.users.set(user.id, { user, password: input.password });
    return user;
  }

  async signIn(input: SignInInput): Promise<UserAccount> {
    const cleanId = input.identifier.trim().toLowerCase();
    for (const entry of this.store.users.values()) {
      const matchesEmail = entry.user.email.value === cleanId;
      const matchesUser = entry.user.username.toLowerCase() === cleanId;
      if ((matchesEmail || matchesUser) && entry.password === input.password) {
        this.store.currentUserId = entry.user.id;
        return entry.user;
      }
    }
    throw new Error("Credenciais inválidas. Confira usuário/e-mail e senha.");
  }

  async signOut(): Promise<void> {
    this.store.currentUserId = null;
  }

  async getCurrentCourier(): Promise<UserAccount | null> {
    if (!this.store.currentUserId) return null;
    return this.store.users.get(this.store.currentUserId)?.user ?? null;
  }

  async updatePreferences(input: UpdateCourierPreferencesInput): Promise<UserAccount> {
    const entry = this.store.users.get(input.courierId);
    if (!entry) throw new Error("Usuário não encontrado.");
    if (input.themePreference) entry.user.setThemePreference(input.themePreference);
    if (input.preferredGps) entry.user.setPreferredGps(input.preferredGps);
    if (input.biometricEnabled !== undefined) {
      entry.user.setBiometricEnabled(input.biometricEnabled);
    }
    return entry.user;
  }

  async deleteAccount(courierId: string): Promise<void> {
    this.store.users.delete(courierId);
    if (this.store.currentUserId === courierId) {
      this.store.currentUserId = null;
    }
  }

  async exportPersonalData(courierId: string): Promise<LgpdPersonalDataExport> {
    const entry = this.store.users.get(courierId);
    if (!entry) throw new Error("Usuário não encontrado.");
    const comp = entry.user.companyId
      ? this.store.companies.get(entry.user.companyId) ?? null
      : null;
    return {
      exportedAt: new Date().toISOString(),
      user: {
        id: entry.user.id,
        username: entry.user.username,
        email: entry.user.email.value,
        role: entry.user.role,
        status: entry.user.status,
        lgpdAcceptedAt: entry.user.lgpdAcceptedAt,
        createdAt: entry.user.createdAt,
      },
      company: comp
        ? { id: comp.id, name: comp.name, baseAddress: comp.baseAddress.raw }
        : null,
      batchesCount: 0,
      note: "Exportação LGPD Art. 18",
    };
  }
}

export class FakeCompanyRepository implements ICompanyRepository {
  constructor(private readonly store: FakeMultiTenantStore) {}

  async getCompanyById(companyId: string): Promise<Company | null> {
    return this.store.companies.get(companyId) ?? null;
  }

  async getCompanyByInviteCode(inviteCode: string): Promise<Company | null> {
    const upper = inviteCode.trim().toUpperCase();
    return (
      [...this.store.companies.values()].find((c) => c.inviteCode.toUpperCase() === upper) ??
      null
    );
  }

  async saveCompany(company: Company): Promise<void> {
    this.store.companies.set(company.id, company);
  }

  async listCompanyCouriers(companyId: string): Promise<UserAccount[]> {
    return [...this.store.users.values()]
      .map((e) => e.user)
      .filter((u) => u.companyId === companyId);
  }

  async updateCourierStatus(
    companyId: string,
    courierId: string,
    status: AccountStatus
  ): Promise<UserAccount> {
    const entry = this.store.users.get(courierId);
    if (!entry || entry.user.companyId !== companyId) {
      throw new Error("Entregador não encontrado nesta empresa.");
    }
    if (status === "APPROVED") entry.user.approve();
    else if (status === "REJECTED") entry.user.reject();
    else if (status === "SUSPENDED") entry.user.suspend();
    return entry.user;
  }

  async removeCourierFromCompany(companyId: string, courierId: string): Promise<void> {
    const entry = this.store.users.get(courierId);
    if (entry && entry.user.companyId === companyId) {
      this.store.users.delete(courierId);
    }
  }
}

export class FakeTelemetryRepository implements ITelemetryRepository {
  public liveByCourier = new Map<string, CourierLiveStatus>();

  async publishCourierLiveStatus(status: CourierLiveStatus): Promise<void> {
    this.liveByCourier.set(status.courierId, status);
  }

  async clearCourierLiveStatus(courierId: string): Promise<void> {
    this.liveByCourier.delete(courierId);
  }

  async listCompanyLiveCouriers(companyId: string): Promise<CourierLiveStatus[]> {
    return [...this.liveByCourier.values()].filter(
      (s) => s.companyId === companyId && s.isOnRoute
    );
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

  async listCompanyBatches(companyId: string, limit = 30): Promise<DeliveryBatch[]> {
    return [...this.batches.values()]
      .filter((b) => b.companyId === companyId)
      .slice(0, limit);
  }

  async getCompanyCourierMetrics(companyId: string): Promise<CourierMetricsSummary[]> {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const byCourier = new Map<string, CourierMetricsSummary>();

    for (const b of this.batches.values()) {
      if (b.companyId !== companyId) continue;
      const existing = byCourier.get(b.courierId) ?? {
        courierId: b.courierId,
        username: b.courierName || b.courierId,
        email: "",
        status: "APPROVED" as const,
        deliveriesToday: 0,
        deliveriesTotal: 0,
        completedBatchesTotal: 0,
        totalDistanceKm: 0,
        isCurrentlyOnRoute: false,
        lastActivityAt: null,
      };
      const completedStops = b.customerStops.filter((s) => s.status === "COMPLETED");
      existing.deliveriesTotal += completedStops.length;
      existing.deliveriesToday += completedStops.filter((s) =>
        (s.completedAt ?? "").startsWith(todayPrefix)
      ).length;
      if (b.status === "COMPLETED") {
        existing.completedBatchesTotal += 1;
        existing.totalDistanceKm += b.totalDistanceKm;
      }
      if (b.status === "IN_PROGRESS") {
        existing.isCurrentlyOnRoute = true;
      }
      existing.lastActivityAt = b.completedAt ?? b.createdAt;
      byCourier.set(b.courierId, existing);
    }

    return [...byCourier.values()];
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
    PIZZARIA PARCEIRA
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
