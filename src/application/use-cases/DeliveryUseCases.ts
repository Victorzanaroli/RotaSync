import { Company } from "../../domain/entities/Company";
import { GpsAppPreference } from "../../domain/entities/Courier";
import { DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { DeliveryStop } from "../../domain/entities/DeliveryStop";
import { IAuthGateway } from "../../domain/repositories/IAuthGateway";
import { IDeliveryBatchRepository } from "../../domain/repositories/IDeliveryBatchRepository";
import {
  INavigationLinkerGateway,
  INotificationGateway,
} from "../../domain/repositories/IDeviceGateways";
import {
  IReceiptOcrGateway,
  OcrExtractionResult,
} from "../../domain/repositories/IReceiptOcrGateway";
import {
  IGeocodingGateway,
  IRouteOptimizerGateway,
} from "../../domain/repositories/IRoutingGateways";
import { ITelemetryRepository } from "../../domain/repositories/ITelemetryRepository";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { PaymentInfo } from "../../domain/value-objects/PaymentInfo";

function generateDomainId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export class GetOrCreateActiveBatchUseCase {
  constructor(private readonly batchRepository: IDeliveryBatchRepository) {}

  async execute(params: {
    courierId: string;
    companyId: string;
    courierName: string;
  }): Promise<DeliveryBatch> {
    const existing = await this.batchRepository.getActiveBatch(params.courierId);
    if (existing) {
      return existing;
    }
    const created = DeliveryBatch.create(
      generateDomainId("batch"),
      params.courierId,
      params.companyId,
      params.courierName
    );
    await this.batchRepository.saveBatch(created);
    return created;
  }
}

export class ScanReceiptPhotoUseCase {
  constructor(private readonly ocrGateway: IReceiptOcrGateway) {}

  async execute(imageUri: string): Promise<OcrExtractionResult> {
    if (!imageUri) {
      throw new Error("Selecione ou capture uma foto válida da notinha.");
    }
    return this.ocrGateway.extractReceiptFromImage(imageUri);
  }
}

export interface UpsertStopInput {
  courierId: string;
  company: Company;
  courierName: string;
  stopId?: string;
  orderNumber?: string;
  customerName?: string;
  addressRaw: string;
  complement?: string;
  itemsSummary: string[];
  notes?: string;
  payment: PaymentInfo;
  photoUri?: string;
}

export class AddOrUpdateStopInBatchUseCase {
  constructor(
    private readonly batchRepository: IDeliveryBatchRepository,
    private readonly geocodingGateway: IGeocodingGateway
  ) {}

  async execute(input: UpsertStopInput): Promise<DeliveryBatch> {
    let batch = await this.batchRepository.getActiveBatch(input.courierId);
    if (!batch) {
      batch = DeliveryBatch.create(
        generateDomainId("batch"),
        input.courierId,
        input.company.id,
        input.courierName
      );
    }

    const address = DeliveryAddress.create(input.addressRaw, input.complement ?? "", {
      city: input.company.defaultCity,
      state: input.company.defaultState,
    });

    let coords: Coordinates | null = null;
    try {
      coords = await this.geocodingGateway.geocode(address);
    } catch {
      coords = null;
    }

    if (input.stopId) {
      const target = batch.customerStops.find((s) => s.id === input.stopId);
      if (target) {
        target.updateDetails({
          orderNumber: input.orderNumber,
          customerName: input.customerName,
          address,
          coordinates: coords ?? target.coordinates,
          itemsSummary: input.itemsSummary,
          notes: input.notes,
          payment: input.payment,
        });
        await this.batchRepository.saveBatch(batch);
        return batch;
      }
    }

    const stop = DeliveryStop.createCustomerStop({
      id: generateDomainId("stop"),
      orderNumber: input.orderNumber,
      customerName: input.customerName,
      address,
      coordinates: coords,
      itemsSummary: input.itemsSummary,
      notes: input.notes,
      payment: input.payment,
      photoUri: input.photoUri,
    });

    batch.addStop(stop);
    await this.batchRepository.saveBatch(batch);
    return batch;
  }
}

export class RemoveStopFromBatchUseCase {
  constructor(private readonly batchRepository: IDeliveryBatchRepository) {}

  async execute(params: { courierId: string; stopId: string }): Promise<DeliveryBatch> {
    const batch = await this.batchRepository.getActiveBatch(params.courierId);
    if (!batch) {
      throw new Error("Nenhuma fila de entregas ativa.");
    }
    batch.removeStop(params.stopId);
    await this.batchRepository.saveBatch(batch);
    return batch;
  }
}

export class OptimizeAndStartBatchRouteUseCase {
  constructor(
    private readonly batchRepository: IDeliveryBatchRepository,
    private readonly geocodingGateway: IGeocodingGateway,
    private readonly routeOptimizerGateway: IRouteOptimizerGateway,
    private readonly telemetryRepository?: ITelemetryRepository
  ) {}

  async execute(params: {
    courierId: string;
    courierName: string;
    company: Company;
    currentPosition?: Coordinates | null;
  }): Promise<DeliveryBatch> {
    const batch = await this.batchRepository.getActiveBatch(params.courierId);
    if (!batch || batch.customerStops.length === 0) {
      throw new Error("Adicione pelo menos 1 notinha antes de calcular a melhor rota.");
    }

    for (const stop of batch.customerStops) {
      if (!stop.coordinates) {
        try {
          const found = await this.geocodingGateway.geocode(stop.address);
          if (found) stop.setCoordinates(found);
        } catch {
          // Segue sem bloquear a rota
        }
      }
    }

    const baseCoords = params.company.baseCoordinates;
    const optimized = await this.routeOptimizerGateway.optimizeRoundTrip(
      baseCoords,
      batch.customerStops.map((s) => ({
        id: s.id,
        coordinates: s.coordinates,
      }))
    );

    batch.applyOptimizedOrder(optimized.orderedStopIds, params.company.baseInfo, {
      polyline: optimized.polyline,
      distanceKm: optimized.totalDistanceKm,
      durationMinutes: optimized.totalDurationMinutes,
    });

    await this.batchRepository.saveBatch(batch);

    // Publica status operacional inicial ao ADM (LGPD: apenas enquanto em rota ativa)
    if (this.telemetryRepository && batch.activeStop) {
      const startPos = params.currentPosition ?? baseCoords;
      await this.telemetryRepository
        .publishCourierLiveStatus({
          courierId: params.courierId,
          companyId: params.company.id,
          username: params.courierName,
          isOnRoute: true,
          latitude: startPos.latitude,
          longitude: startPos.longitude,
          activeBatchId: batch.id,
          activeProgressLabel: batch.activeProgressLabel,
          currentDestinationAddress: batch.activeStop.address.raw,
          completedStopsInBatch: batch.completedCustomerStopsCount,
          totalStopsInBatch: batch.customerStops.length,
          updatedAt: new Date().toISOString(),
        })
        .catch(() => undefined);
    }

    return batch;
  }
}

export class PublishCourierLiveLocationUseCase {
  constructor(private readonly telemetryRepository: ITelemetryRepository) {}

  async execute(params: {
    courierId: string;
    companyId: string;
    courierName: string;
    batch: DeliveryBatch;
    coordinates: Coordinates;
  }): Promise<void> {
    // Regra estrita LGPD: NUNCA envia localização se não houver rota ativa em andamento!
    if (params.batch.status !== "IN_PROGRESS" || !params.batch.activeStop) {
      await this.telemetryRepository.clearCourierLiveStatus(params.courierId);
      return;
    }

    await this.telemetryRepository.publishCourierLiveStatus({
      courierId: params.courierId,
      companyId: params.companyId,
      username: params.courierName,
      isOnRoute: true,
      latitude: params.coordinates.latitude,
      longitude: params.coordinates.longitude,
      activeBatchId: params.batch.id,
      activeProgressLabel: params.batch.activeProgressLabel,
      currentDestinationAddress: params.batch.activeStop.address.raw,
      completedStopsInBatch: params.batch.completedCustomerStopsCount,
      totalStopsInBatch: params.batch.customerStops.length,
      updatedAt: new Date().toISOString(),
    });
  }
}

export class LaunchActiveStopNavigationUseCase {
  constructor(
    private readonly navigationLinker: INavigationLinkerGateway,
    private readonly notificationGateway: INotificationGateway,
    private readonly authGateway: IAuthGateway
  ) {}

  async execute(params: {
    courierId: string;
    batch: DeliveryBatch;
    companyName: string;
    gpsApp: GpsAppPreference;
  }): Promise<{ openedApp: GpsAppPreference; usedWebFallback: boolean }> {
    const activeStop = params.batch.activeStop;
    if (!activeStop) {
      throw new Error("Não há parada ativa para navegar.");
    }

    const currentUser = await this.authGateway.getCurrentCourier();
    if (currentUser && currentUser.preferredGps !== params.gpsApp) {
      await this.authGateway.updatePreferences({
        courierId: params.courierId,
        preferredGps: params.gpsApp,
      });
    }

    try {
      await this.notificationGateway.showActiveDeliverySummary({
        progressLabel: params.batch.activeProgressLabel,
        stop: activeStop,
      });
    } catch {
      // Nunca impede abrir o GPS
    }

    return this.navigationLinker.openTurnByTurnNavigation({
      app: params.gpsApp,
      addressQuery: activeStop.address.geocodingQuery,
      coordinates: activeStop.coordinates,
      label: activeStop.isStoreReturn
        ? params.companyName
        : activeStop.customerName || activeStop.address.raw,
    });
  }
}

export class ConfirmActiveStopDeliveryUseCase {
  constructor(
    private readonly batchRepository: IDeliveryBatchRepository,
    private readonly routeOptimizerGateway: IRouteOptimizerGateway,
    private readonly notificationGateway: INotificationGateway,
    private readonly telemetryRepository?: ITelemetryRepository
  ) {}

  async execute(params: {
    courierId: string;
    companyId: string;
    courierName: string;
    currentPosition?: Coordinates | null;
  }): Promise<DeliveryBatch> {
    const batch = await this.batchRepository.getActiveBatch(params.courierId);
    if (!batch) {
      throw new Error("Nenhuma rota ativa encontrada.");
    }

    const nextStop = batch.confirmActiveStop();

    if (nextStop) {
      const remainingCoords = batch.stops
        .filter((s) => s.status !== "COMPLETED" && s.coordinates !== null)
        .map((s) => s.coordinates!);

      if (params.currentPosition && remainingCoords.length > 0) {
        try {
          const recalculated =
            await this.routeOptimizerGateway.calculateRouteThroughRemainingStops(
              params.currentPosition,
              remainingCoords
            );
          batch.updateActiveLegMetrics({
            polyline: recalculated.polyline,
            distanceKm: recalculated.distanceKm,
            durationMinutes: recalculated.durationMinutes,
          });
        } catch {
          // Mantém polilinha anterior
        }
      }

      if (this.telemetryRepository) {
        await this.telemetryRepository
          .publishCourierLiveStatus({
            courierId: params.courierId,
            companyId: params.companyId,
            username: params.courierName,
            isOnRoute: true,
            latitude: params.currentPosition?.latitude ?? null,
            longitude: params.currentPosition?.longitude ?? null,
            activeBatchId: batch.id,
            activeProgressLabel: batch.activeProgressLabel,
            currentDestinationAddress: nextStop.address.raw,
            completedStopsInBatch: batch.completedCustomerStopsCount,
            totalStopsInBatch: batch.customerStops.length,
            updatedAt: new Date().toISOString(),
          })
          .catch(() => undefined);
      }

      try {
        await this.notificationGateway.showActiveDeliverySummary({
          progressLabel: batch.activeProgressLabel,
          stop: nextStop,
        });
      } catch {
        // Ignora
      }
    } else {
      // Rota finalizada (chegou de volta à base) -> encerra telemetria GPS imediatamente (LGPD)!
      if (this.telemetryRepository) {
        await this.telemetryRepository
          .clearCourierLiveStatus(params.courierId)
          .catch(() => undefined);
      }
      try {
        await this.notificationGateway.dismissActiveDeliverySummary();
      } catch {
        // Ignora
      }
    }

    await this.batchRepository.saveBatch(batch);
    return batch;
  }
}

export class CancelActiveBatchUseCase {
  constructor(
    private readonly batchRepository: IDeliveryBatchRepository,
    private readonly notificationGateway: INotificationGateway,
    private readonly telemetryRepository?: ITelemetryRepository
  ) {}

  async execute(params: {
    courierId: string;
    companyId: string;
    courierName: string;
    batchId: string;
  }): Promise<DeliveryBatch> {
    await this.batchRepository.deleteBatch(params.batchId);
    if (this.telemetryRepository) {
      await this.telemetryRepository
        .clearCourierLiveStatus(params.courierId)
        .catch(() => undefined);
    }
    try {
      await this.notificationGateway.dismissActiveDeliverySummary();
    } catch {
      // Ignora
    }
    const fresh = DeliveryBatch.create(
      generateDomainId("batch"),
      params.courierId,
      params.companyId,
      params.courierName
    );
    await this.batchRepository.saveBatch(fresh);
    return fresh;
  }
}
