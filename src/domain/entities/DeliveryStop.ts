import { DIVINO_SABOR_STORE } from "../constants/store";
import { Coordinates } from "../value-objects/Coordinates";
import { DeliveryAddress } from "../value-objects/DeliveryAddress";
import { PaymentInfo } from "../value-objects/PaymentInfo";

export type StopType = "CUSTOMER_DELIVERY" | "STORE_RETURN";
export type StopStatus = "PENDING" | "ACTIVE" | "COMPLETED";

export interface CreateCustomerStopParams {
  id: string;
  orderNumber?: string;
  customerName?: string;
  address: DeliveryAddress;
  coordinates?: Coordinates | null;
  itemsSummary: string[];
  notes?: string;
  payment: PaymentInfo;
  photoUri?: string;
  sequenceOrder?: number;
  status?: StopStatus;
  completedAt?: string | null;
}

export class DeliveryStop {
  public readonly id: string;
  public readonly type: StopType;
  private _orderNumber: string;
  private _customerName: string;
  private _address: DeliveryAddress;
  private _coordinates: Coordinates | null;
  private _itemsSummary: string[];
  private _notes: string;
  private _payment: PaymentInfo;
  private _photoUri: string | null;
  private _sequenceOrder: number;
  private _status: StopStatus;
  private _completedAt: string | null;

  private constructor(params: {
    id: string;
    type: StopType;
    orderNumber: string;
    customerName: string;
    address: DeliveryAddress;
    coordinates: Coordinates | null;
    itemsSummary: string[];
    notes: string;
    payment: PaymentInfo;
    photoUri: string | null;
    sequenceOrder: number;
    status: StopStatus;
    completedAt: string | null;
  }) {
    this.id = params.id;
    this.type = params.type;
    this._orderNumber = params.orderNumber;
    this._customerName = params.customerName;
    this._address = params.address;
    this._coordinates = params.coordinates;
    this._itemsSummary =
      params.itemsSummary.length > 0 ? params.itemsSummary : ["Itens conforme notinha"];
    this._notes = params.notes;
    this._payment = params.payment;
    this._photoUri = params.photoUri;
    this._sequenceOrder = params.sequenceOrder;
    this._status = params.status;
    this._completedAt = params.completedAt;
  }

  static createCustomerStop(params: CreateCustomerStopParams): DeliveryStop {
    const cleanItems = params.itemsSummary
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    return new DeliveryStop({
      id: params.id,
      type: "CUSTOMER_DELIVERY",
      orderNumber: (params.orderNumber ?? "").trim(),
      customerName: (params.customerName ?? "").trim(),
      address: params.address,
      coordinates: params.coordinates ?? null,
      itemsSummary: cleanItems,
      notes: (params.notes ?? "").trim(),
      payment: params.payment,
      photoUri: params.photoUri ?? null,
      sequenceOrder: params.sequenceOrder ?? 0,
      status: params.status ?? "PENDING",
      completedAt: params.completedAt ?? null,
    });
  }

  static createStoreReturn(
    id: string,
    sequenceOrder: number,
    storeCoordinates: Coordinates = DIVINO_SABOR_STORE.coordinates,
    status: StopStatus = "PENDING",
    completedAt: string | null = null
  ): DeliveryStop {
    return new DeliveryStop({
      id,
      type: "STORE_RETURN",
      orderNumber: "LOJA",
      customerName: DIVINO_SABOR_STORE.shortName,
      address: DeliveryAddress.create(DIVINO_SABOR_STORE.addressRaw),
      coordinates: storeCoordinates,
      itemsSummary: ["Retornar à loja Divino Sabor para conferência das notinhas e novos pedidos."],
      notes: "Ponto de retorno obrigatório",
      payment: PaymentInfo.paid(),
      photoUri: null,
      sequenceOrder,
      status,
      completedAt,
    });
  }

  get orderNumber(): string {
    return this._orderNumber;
  }
  get customerName(): string {
    return this._customerName;
  }
  get address(): DeliveryAddress {
    return this._address;
  }
  get coordinates(): Coordinates | null {
    return this._coordinates;
  }
  get itemsSummary(): readonly string[] {
    return this._itemsSummary;
  }
  get notes(): string {
    return this._notes;
  }
  get payment(): PaymentInfo {
    return this._payment;
  }
  get photoUri(): string | null {
    return this._photoUri;
  }
  get sequenceOrder(): number {
    return this._sequenceOrder;
  }
  get status(): StopStatus {
    return this._status;
  }
  get completedAt(): string | null {
    return this._completedAt;
  }

  get isStoreReturn(): boolean {
    return this.type === "STORE_RETURN";
  }

  updateDetails(params: {
    orderNumber?: string;
    customerName?: string;
    address?: DeliveryAddress;
    coordinates?: Coordinates | null;
    itemsSummary?: string[];
    notes?: string;
    payment?: PaymentInfo;
  }): void {
    if (this.isStoreReturn) {
      throw new Error("A parada fixa de retorno à loja não pode ser alterada.");
    }
    if (params.orderNumber !== undefined) this._orderNumber = params.orderNumber.trim();
    if (params.customerName !== undefined) this._customerName = params.customerName.trim();
    if (params.address !== undefined) this._address = params.address;
    if (params.coordinates !== undefined) this._coordinates = params.coordinates;
    if (params.itemsSummary !== undefined) {
      const clean = params.itemsSummary.map((i) => i.trim()).filter(Boolean);
      this._itemsSummary = clean.length > 0 ? clean : ["Itens conforme notinha"];
    }
    if (params.notes !== undefined) this._notes = params.notes.trim();
    if (params.payment !== undefined) this._payment = params.payment;
  }

  setCoordinates(coords: Coordinates | null): void {
    this._coordinates = coords;
  }

  setSequenceOrder(order: number): void {
    this._sequenceOrder = order;
  }

  activate(): void {
    this._status = "ACTIVE";
  }

  markPending(): void {
    this._status = "PENDING";
    this._completedAt = null;
  }

  complete(timestamp = new Date().toISOString()): void {
    this._status = "COMPLETED";
    this._completedAt = timestamp;
  }
}
