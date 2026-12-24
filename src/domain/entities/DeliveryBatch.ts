import { CompanyBaseInfo } from "./Company";
import { DeliveryStop } from "./DeliveryStop";

export type BatchStatus = "DRAFT" | "IN_PROGRESS" | "COMPLETED";

export class DeliveryBatch {
  public readonly id: string;
  public readonly companyId: string;
  public readonly courierId: string;
  public readonly courierName: string;
  private _status: BatchStatus;
  private _stops: DeliveryStop[];
  private _routePolyline: [number, number][];
  private _totalDistanceKm: number;
  private _totalDurationMinutes: number;
  public readonly createdAt: string;
  private _completedAt: string | null;

  private constructor(params: {
    id: string;
    companyId: string;
    courierId: string;
    courierName: string;
    status: BatchStatus;
    stops: DeliveryStop[];
    routePolyline: [number, number][];
    totalDistanceKm: number;
    totalDurationMinutes: number;
    createdAt: string;
    completedAt: string | null;
  }) {
    this.id = params.id;
    this.companyId = params.companyId;
    this.courierId = params.courierId;
    this.courierName = params.courierName;
    this._status = params.status;
    this._stops = params.stops;
    this._routePolyline = params.routePolyline;
    this._totalDistanceKm = params.totalDistanceKm;
    this._totalDurationMinutes = params.totalDurationMinutes;
    this.createdAt = params.createdAt;
    this._completedAt = params.completedAt;
  }

  static create(
    id: string,
    courierId: string,
    companyId = "default-company",
    courierName = ""
  ): DeliveryBatch {
    if (!id || !courierId) {
      throw new Error("ID do lote e do entregador são obrigatórios.");
    }
    return new DeliveryBatch({
      id,
      companyId,
      courierId,
      courierName,
      status: "DRAFT",
      stops: [],
      routePolyline: [],
      totalDistanceKm: 0,
      totalDurationMinutes: 0,
      createdAt: new Date().toISOString(),
      completedAt: null,
    });
  }

  static restore(params: {
    id: string;
    companyId?: string;
    courierId: string;
    courierName?: string;
    status: BatchStatus;
    stops: DeliveryStop[];
    routePolyline?: [number, number][];
    totalDistanceKm?: number;
    totalDurationMinutes?: number;
    createdAt: string;
    completedAt?: string | null;
  }): DeliveryBatch {
    const sorted = [...params.stops].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    return new DeliveryBatch({
      id: params.id,
      companyId: params.companyId ?? "default-company",
      courierId: params.courierId,
      courierName: params.courierName ?? "",
      status: params.status,
      stops: sorted,
      routePolyline: params.routePolyline ?? [],
      totalDistanceKm: params.totalDistanceKm ?? 0,
      totalDurationMinutes: params.totalDurationMinutes ?? 0,
      createdAt: params.createdAt,
      completedAt: params.completedAt ?? null,
    });
  }

  get status(): BatchStatus {
    return this._status;
  }

  get stops(): readonly DeliveryStop[] {
    return this._stops;
  }

  get customerStops(): DeliveryStop[] {
    return this._stops.filter((s) => s.type === "CUSTOMER_DELIVERY");
  }

  get completedCustomerStopsCount(): number {
    return this.customerStops.filter((s) => s.status === "COMPLETED").length;
  }

  get routePolyline(): readonly [number, number][] {
    return this._routePolyline;
  }

  get totalDistanceKm(): number {
    return this._totalDistanceKm;
  }

  get totalDurationMinutes(): number {
    return this._totalDurationMinutes;
  }

  get completedAt(): string | null {
    return this._completedAt;
  }

  get activeStop(): DeliveryStop | null {
    return this._stops.find((s) => s.status === "ACTIVE") ?? null;
  }

  get activeProgressLabel(): string {
    const active = this.activeStop;
    if (!active) return "Rota concluída";
    if (active.isStoreReturn) return "Retorno à Base";

    const customers = this.customerStops;
    const index = customers.findIndex((s) => s.id === active.id);
    return `Entrega ${index + 1} de ${customers.length}`;
  }

  addStop(stop: DeliveryStop): void {
    if (this._status === "COMPLETED") {
      throw new Error("Não é possível adicionar pedidos a uma rota finalizada.");
    }
    if (stop.isStoreReturn) {
      throw new Error("O retorno à base é adicionado automaticamente na otimização.");
    }
    stop.setSequenceOrder(this.customerStops.length + 1);
    this._stops = [...this.customerStops, stop];
    if (this._status === "IN_PROGRESS") {
      this._status = "DRAFT";
    }
  }

  removeStop(stopId: string): void {
    this._stops = this.customerStops
      .filter((s) => s.id !== stopId)
      .map((s, idx) => {
        s.setSequenceOrder(idx + 1);
        return s;
      });
  }

  applyOptimizedOrder(
    orderedCustomerStopIds: string[],
    companyBase: CompanyBaseInfo,
    metrics?: {
      polyline?: [number, number][];
      distanceKm?: number;
      durationMinutes?: number;
    }
  ): void {
    const customers = this.customerStops;
    if (customers.length === 0) {
      throw new Error("Adicione pelo menos 1 pedido antes de otimizar a rota.");
    }

    const byId = new Map(customers.map((s) => [s.id, s]));
    const reordered: DeliveryStop[] = [];

    for (const id of orderedCustomerStopIds) {
      const found = byId.get(id);
      if (found) {
        reordered.push(found);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      reordered.push(remaining);
    }

    reordered.forEach((stop, index) => {
      stop.setSequenceOrder(index + 1);
      if (index === 0) {
        stop.activate();
      } else {
        stop.markPending();
      }
    });

    const returnStop = DeliveryStop.createStoreReturn(
      `${this.id}-base-return`,
      reordered.length + 1,
      companyBase,
      "PENDING"
    );

    this._stops = [...reordered, returnStop];
    this._status = "IN_PROGRESS";
    this._routePolyline = metrics?.polyline ?? [];
    this._totalDistanceKm = metrics?.distanceKm ?? 0;
    this._totalDurationMinutes = metrics?.durationMinutes ?? 0;
  }

  updateActiveLegMetrics(metrics: {
    polyline?: [number, number][];
    distanceKm?: number;
    durationMinutes?: number;
  }): void {
    if (metrics.polyline) this._routePolyline = metrics.polyline;
    if (typeof metrics.distanceKm === "number") this._totalDistanceKm = metrics.distanceKm;
    if (typeof metrics.durationMinutes === "number") {
      this._totalDurationMinutes = metrics.durationMinutes;
    }
  }

  confirmActiveStop(): DeliveryStop | null {
    const currentIndex = this._stops.findIndex((s) => s.status === "ACTIVE");
    if (currentIndex === -1) {
      return null;
    }

    this._stops[currentIndex].complete();

    const nextStop = this._stops[currentIndex + 1] ?? null;
    if (nextStop) {
      nextStop.activate();
      return nextStop;
    }

    this._status = "COMPLETED";
    this._completedAt = new Date().toISOString();
    return null;
  }
}
