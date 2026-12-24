import { BusinessSegment, Company } from "../../domain/entities/Company";
import {
  CompanyDispatchOverview,
  CourierLiveStatus,
  CourierMetricsSummary,
} from "../../domain/entities/CourierTelemetry";
import { DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { AccountStatus, UserAccount } from "../../domain/entities/UserAccount";
import { IAuthGateway } from "../../domain/repositories/IAuthGateway";
import { ICompanyRepository } from "../../domain/repositories/ICompanyRepository";
import { IDeliveryBatchRepository } from "../../domain/repositories/IDeliveryBatchRepository";
import { IGeocodingGateway } from "../../domain/repositories/IRoutingGateways";
import { ITelemetryRepository } from "../../domain/repositories/ITelemetryRepository";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { Email } from "../../domain/value-objects/Email";
import { Password } from "../../domain/value-objects/Password";

export interface AdminDashboardSnapshot {
  company: Company;
  overview: CompanyDispatchOverview;
  liveCouriers: CourierLiveStatus[];
  recentBatches: DeliveryBatch[];
  courierMetrics: CourierMetricsSummary[];
  pendingCouriers: UserAccount[];
  approvedCouriers: UserAccount[];
}

export class GetAdminDashboardUseCase {
  constructor(
    private readonly companyRepository: ICompanyRepository,
    private readonly batchRepository: IDeliveryBatchRepository,
    private readonly telemetryRepository: ITelemetryRepository
  ) {}

  async execute(companyId: string): Promise<AdminDashboardSnapshot> {
    const company = await this.companyRepository.getCompanyById(companyId);
    if (!company) {
      throw new Error("Empresa não encontrada.");
    }

    const [allCouriers, liveCouriers, recentBatches, rawMetrics] = await Promise.all([
      this.companyRepository.listCompanyCouriers(companyId),
      this.telemetryRepository.listCompanyLiveCouriers(companyId),
      this.batchRepository.listCompanyBatches(companyId, 30),
      this.batchRepository.getCompanyCourierMetrics(companyId),
    ]);

    const onlyCouriers = allCouriers.filter((u) => !u.isAdmin);
    const pendingCouriers = onlyCouriers.filter((u) => u.status === "PENDING_APPROVAL");
    const approvedCouriers = onlyCouriers.filter((u) => u.status === "APPROVED");

    const liveSet = new Set(liveCouriers.filter((l) => l.isOnRoute).map((l) => l.courierId));
    const metricsMap = new Map(rawMetrics.map((m) => [m.courierId, m]));

    const courierMetrics: CourierMetricsSummary[] = onlyCouriers.map((u) => {
      const m = metricsMap.get(u.id);
      return {
        courierId: u.id,
        username: u.username,
        email: u.email.value,
        status: u.status,
        deliveriesToday: m?.deliveriesToday ?? 0,
        deliveriesTotal: m?.deliveriesTotal ?? 0,
        completedBatchesTotal: m?.completedBatchesTotal ?? 0,
        totalDistanceKm: m?.totalDistanceKm ?? 0,
        isCurrentlyOnRoute: liveSet.has(u.id),
        lastActivityAt: m?.lastActivityAt ?? null,
      };
    });

    // Ordena por entregas hoje (quem mais entregou no topo)
    courierMetrics.sort(
      (a, b) => b.deliveriesToday - a.deliveriesToday || b.deliveriesTotal - a.deliveriesTotal
    );

    const activeBatches = recentBatches.filter((b) => b.status === "IN_PROGRESS");
    let activeOrdersOutCount = 0;
    let activeAmountToChargeCents = 0;
    let activePaidOrdersCount = 0;

    for (const batch of activeBatches) {
      for (const stop of batch.customerStops) {
        if (stop.status !== "COMPLETED") {
          activeOrdersOutCount += 1;
          if (stop.payment.isPaid) {
            activePaidOrdersCount += 1;
          } else if (stop.payment.amountCents) {
            activeAmountToChargeCents += stop.payment.amountCents;
          }
        }
      }
    }

    const deliveriesToday = courierMetrics.reduce((acc, m) => acc + m.deliveriesToday, 0);

    return {
      company,
      overview: {
        deliveriesToday,
        activeRoutesCount: activeBatches.length,
        activeOrdersOutCount,
        pendingApprovalsCount: pendingCouriers.length,
        approvedCouriersCount: approvedCouriers.length,
        activeAmountToChargeCents,
        activePaidOrdersCount,
      },
      liveCouriers: liveCouriers.filter((l) => l.isOnRoute),
      recentBatches,
      courierMetrics,
      pendingCouriers,
      approvedCouriers,
    };
  }
}

export class UpdateCourierAccountStatusUseCase {
  constructor(private readonly companyRepository: ICompanyRepository) {}

  async execute(params: {
    companyId: string;
    courierId: string;
    status: AccountStatus;
  }): Promise<UserAccount> {
    return this.companyRepository.updateCourierStatus(
      params.companyId,
      params.courierId,
      params.status
    );
  }
}

export class AdminCreateCourierUseCase {
  constructor(private readonly authGateway: IAuthGateway) {}

  async execute(params: {
    companyId: string;
    username: string;
    email: string;
    password: string;
  }): Promise<UserAccount> {
    if (params.username.trim().length < 2) {
      throw new Error("Informe o nome do entregador (mínimo 2 caracteres).");
    }
    Email.create(params.email);
    Password.create(params.password);

    return this.authGateway.adminCreateCourier({
      companyId: params.companyId,
      username: params.username.trim(),
      email: params.email.trim(),
      password: params.password,
    });
  }
}

export class UpdateCompanyBaseSettingsUseCase {
  constructor(
    private readonly companyRepository: ICompanyRepository,
    private readonly geocodingGateway: IGeocodingGateway
  ) {}

  async execute(params: {
    companyId: string;
    name: string;
    businessType: BusinessSegment;
    baseAddressRaw: string;
    baseCoordinates?: Coordinates | null;
    defaultCity: string;
    defaultState: string;
  }): Promise<Company> {
    const company = await this.companyRepository.getCompanyById(params.companyId);
    if (!company) {
      throw new Error("Empresa não encontrada.");
    }

    const address = DeliveryAddress.create(params.baseAddressRaw, "", {
      city: params.defaultCity,
      state: params.defaultState,
    });

    let coords = params.baseCoordinates ?? null;
    if (!coords) {
      try {
        coords = await this.geocodingGateway.geocode(address);
      } catch {
        coords = null;
      }
    }

    company.updateSettings({
      name: params.name,
      businessType: params.businessType,
      baseAddress: address,
      baseCoordinates: coords ?? company.baseCoordinates,
      defaultCity: params.defaultCity,
      defaultState: params.defaultState,
    });

    await this.companyRepository.saveCompany(company);
    return company;
  }
}
