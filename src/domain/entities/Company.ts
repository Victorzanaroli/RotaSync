import { Coordinates } from "../value-objects/Coordinates";
import { DeliveryAddress } from "../value-objects/DeliveryAddress";

export type BusinessSegment =
  | "Pizzaria"
  | "Lanchonete"
  | "Restaurante"
  | "Pizzaria & Lanchonete"
  | "Delivery Geral";

export interface CompanyBaseInfo {
  name: string;
  baseAddress: DeliveryAddress;
  baseCoordinates: Coordinates;
  defaultCity: string;
  defaultState: string;
}

export interface CompanyProps {
  id: string;
  name: string;
  businessType?: BusinessSegment;
  inviteCode: string;
  baseAddress: DeliveryAddress;
  baseCoordinates: Coordinates;
  defaultCity: string;
  defaultState: string;
  createdAt?: string;
}

export class Company {
  public readonly id: string;
  private _name: string;
  private _businessType: BusinessSegment;
  public readonly inviteCode: string;
  private _baseAddress: DeliveryAddress;
  private _baseCoordinates: Coordinates;
  private _defaultCity: string;
  private _defaultState: string;
  public readonly createdAt: string;

  private constructor(props: CompanyProps) {
    const cleanName = props.name.trim();
    if (cleanName.length < 2) {
      throw new Error("Informe o nome da empresa (mínimo 2 caracteres).");
    }
    const cleanCode = props.inviteCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      throw new Error("Código de convite da empresa inválido.");
    }

    this.id = props.id;
    this._name = cleanName;
    this._businessType = props.businessType ?? "Pizzaria";
    this.inviteCode = cleanCode;
    this._baseAddress = props.baseAddress;
    this._baseCoordinates = props.baseCoordinates;
    this._defaultCity = props.defaultCity.trim();
    this._defaultState = props.defaultState.trim().toUpperCase();
    this.createdAt = props.createdAt ?? new Date().toISOString();
  }

  static create(props: CompanyProps): Company {
    return new Company(props);
  }

  static generateInviteCode(companyName: string): string {
    const prefix = companyName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "ROTA";
    const suffix = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${suffix}`;
  }

  get name(): string {
    return this._name;
  }

  get businessType(): BusinessSegment {
    return this._businessType;
  }

  get baseAddress(): DeliveryAddress {
    return this._baseAddress;
  }

  get baseCoordinates(): Coordinates {
    return this._baseCoordinates;
  }

  get defaultCity(): string {
    return this._defaultCity;
  }

  get defaultState(): string {
    return this._defaultState;
  }

  get baseInfo(): CompanyBaseInfo {
    return {
      name: this._name,
      baseAddress: this._baseAddress,
      baseCoordinates: this._baseCoordinates,
      defaultCity: this._defaultCity,
      defaultState: this._defaultState,
    };
  }

  updateSettings(params: {
    name?: string;
    businessType?: BusinessSegment;
    baseAddress?: DeliveryAddress;
    baseCoordinates?: Coordinates;
    defaultCity?: string;
    defaultState?: string;
  }): void {
    if (params.name !== undefined) {
      const clean = params.name.trim();
      if (clean.length < 2) {
        throw new Error("Informe um nome válido para a empresa.");
      }
      this._name = clean;
    }
    if (params.businessType !== undefined) {
      this._businessType = params.businessType;
    }
    if (params.baseAddress !== undefined) {
      this._baseAddress = params.baseAddress;
    }
    if (params.baseCoordinates !== undefined) {
      this._baseCoordinates = params.baseCoordinates;
    }
    if (params.defaultCity !== undefined) {
      this._defaultCity = params.defaultCity.trim();
    }
    if (params.defaultState !== undefined) {
      this._defaultState = params.defaultState.trim().toUpperCase();
    }
  }
}
