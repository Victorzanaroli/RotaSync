import { DIVINO_SABOR_STORE } from "../../domain/constants/store";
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
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { PaymentInfo } from "../../domain/value-objects/PaymentInfo";

function generateDomainId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export class GetOrCreateActiveBatchUseCase {
  constructor(private readonly batchRepository: IDeliveryBatchRepository) {}

  async execute(courierId: string): Promise<DeliveryBatch> {
    const existing = await this.batchRepository.getActiveBatch(courierId);
    if (existing) {
      return existing;
    }
    const created = DeliveryBatch.create(generateDomainId("batch"), courierId);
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
      batch = DeliveryBatch.create(generateDomainId("batch"), input.courierId);
    }

    const address = DeliveryAddress.create(input.addressRaw, input.complement ?? "");
    let coords: Coordinates | null = null;
    try {
      coords = await this.geocodingGateway.geocode(address);
    } catch {
      // Resiliência (SPEC 5): Se o Nominatim falhar ou a internet oscilar na chuva,
      // mantemos coords = null e o pedido continua 100% funcional via texto para Google Maps/Waze!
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
    private readonly routeOptimizerGateway: IRouteOptimizerGateway
  ) {}

  async execute(params: { courierId: string }): Promise<DeliveryBatch> {
    const batch = await this.batchRepository.getActiveBatch(params.courierId);
    if (!batch || batch.customerStops.length === 0) {
      throw new Error("Adicione pelo menos 1 notinha antes de calcular a melhor rota.");
    }

    // Tenta geocodificar paradas que ainda estejam sem coordenadas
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

    // Geocodifica (ou usa coordenada padrão cacheada) a Loja Divino Sabor
    let storeCoords: Coordinates = DIVINO_SABOR_STORE.coordinates;
    try {
      const exactStore = await this.geocodingGateway.geocode(
        DeliveryAddress.create(DIVINO_SABOR_STORE.addressRaw)
      );
      if (exactStore) storeCoords = exactStore;
    } catch {
      storeCoords = DIVINO_SABOR_STORE.coordinates;
    }

    const optimized = await this.routeOptimizerGateway.optimizeRoundTrip(
      storeCoords,
      batch.customerStops.map((s) => ({
        id: s.id,
        coordinates: s.coordinates,
      }))
    );

    batch.applyOptimizedOrder(optimized.orderedStopIds, storeCoords, {
      polyline: optimized.polyline,
      distanceKm: optimized.totalDistanceKm,
      durationMinutes: optimized.totalDurationMinutes,
    });

    await this.batchRepository.saveBatch(batch);
    return batch;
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
    gpsApp: GpsAppPreference;
  }): Promise<{ openedApp: GpsAppPreference; usedWebFallback: boolean }> {
    const activeStop = params.batch.activeStop;
    if (!activeStop) {
      throw new Error("Não há parada ativa para navegar.");
    }

    // Memoriza a escolha de GPS no perfil do entregador (SPEC 4.4.2)
    const currentCourier = await this.authGateway.getCurrentCourier();
    if (currentCourier && currentCourier.preferredGps !== params.gpsApp) {
      await this.authGateway.updatePreferences({
        courierId: params.courierId,
        preferredGps: params.gpsApp,
      });
    }

    // Dispara notificação fixa no topo com resumo de pagamento e itens (SPEC 2 / 4.4.2)
    try {
      await this.notificationGateway.showActiveDeliverySummary({
        progressLabel: params.batch.activeProgressLabel,
        stop: activeStop,
      });
    } catch {
      // Nunca impede abrir o GPS caso o usuário tenha negado permissão de notificação
    }

    return this.navigationLinker.openTurnByTurnNavigation({
      app: params.gpsApp,
      addressQuery: activeStop.address.geocodingQuery,
      coordinates: activeStop.coordinates,
      label: activeStop.isStoreReturn
        ? DIVINO_SABOR_STORE.shortName
        : activeStop.customerName || activeStop.address.raw,
    });
  }
}

export class ConfirmActiveStopDeliveryUseCase {
  constructor(
    private readonly batchRepository: IDeliveryBatchRepository,
    private readonly routeOptimizerGateway: IRouteOptimizerGateway,
    private readonly notificationGateway: INotificationGateway
  ) {}

  async execute(params: {
    courierId: string;
    currentPosition?: Coordinates | null;
  }): Promise<DeliveryBatch> {
    const batch = await this.batchRepository.getActiveBatch(params.courierId);
    if (!batch) {
      throw new Error("Nenhuma rota ativa encontrada.");
    }

    const nextStop = batch.confirmActiveStop();

    if (nextStop) {
      // Recalcula o traçado no mapa a partir da posição atual do motoboy até as paradas restantes (SPEC 4.5.5)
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
          // Mantém polilinha anterior se estiver sem sinal no momento da confirmação
        }
      }

      try {
        await this.notificationGateway.showActiveDeliverySummary({
          progressLabel: batch.activeProgressLabel,
          stop: nextStop,
        });
      } catch {
        // Ignora erro de permissão de notificação
      }
    } else {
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
    private readonly notificationGateway: INotificationGateway
  ) {}

  async execute(params: { courierId: string; batchId: string }): Promise<DeliveryBatch> {
    await this.batchRepository.deleteBatch(params.batchId);
    try {
      await this.notificationGateway.dismissActiveDeliverySummary();
    } catch {
      // Ignora
    }
    const fresh = DeliveryBatch.create(generateDomainId("batch"), params.courierId);
    await this.batchRepository.saveBatch(fresh);
    return fresh;
  }
}
