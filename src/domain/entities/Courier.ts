import { Email } from "../value-objects/Email";

export type ThemeMode = "dark" | "light";
export type GpsAppPreference = "google_maps" | "waze";

export interface CourierProps {
  id: string;
  username: string;
  email: Email;
  themePreference?: ThemeMode;
  preferredGps?: GpsAppPreference;
  biometricEnabled?: boolean;
  createdAt?: string;
}

export class Courier {
  public readonly id: string;
  private _username: string;
  public readonly email: Email;
  private _themePreference: ThemeMode;
  private _preferredGps: GpsAppPreference;
  private _biometricEnabled: boolean;
  public readonly createdAt: string;

  private constructor(props: CourierProps) {
    const cleanUser = props.username.trim();
    if (cleanUser.length < 2) {
      throw new Error("Nome de usuário deve ter pelo menos 2 caracteres.");
    }
    this.id = props.id;
    this._username = cleanUser;
    this.email = props.email;
    this._themePreference = props.themePreference ?? "dark"; // Modo Escuro como padrão inicial (SPEC 2)
    this._preferredGps = props.preferredGps ?? "google_maps"; // Google Maps como padrão (SPEC 2 / 4.4)
    this._biometricEnabled = props.biometricEnabled ?? false;
    this.createdAt = props.createdAt ?? new Date().toISOString();
  }

  static create(props: CourierProps): Courier {
    return new Courier(props);
  }

  get username(): string {
    return this._username;
  }

  get themePreference(): ThemeMode {
    return this._themePreference;
  }

  get preferredGps(): GpsAppPreference {
    return this._preferredGps;
  }

  get biometricEnabled(): boolean {
    return this._biometricEnabled;
  }

  setThemePreference(theme: ThemeMode): void {
    this._themePreference = theme;
  }

  setPreferredGps(gps: GpsAppPreference): void {
    this._preferredGps = gps;
  }

  setBiometricEnabled(enabled: boolean): void {
    this._biometricEnabled = enabled;
  }
}
