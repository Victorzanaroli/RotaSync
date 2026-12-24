import { Email } from "../value-objects/Email";

export type ThemeMode = "dark" | "light";
export type GpsAppPreference = "google_maps" | "waze";
export type UserRole = "ADMIN" | "COURIER";
export type AccountStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "SUSPENDED";

export interface UserAccountProps {
  id: string;
  companyId: string | null;
  username: string;
  email: Email;
  role?: UserRole;
  status?: AccountStatus;
  themePreference?: ThemeMode;
  preferredGps?: GpsAppPreference;
  biometricEnabled?: boolean;
  lgpdAcceptedAt?: string | null;
  createdAt?: string;
}

export class UserAccount {
  public readonly id: string;
  private _companyId: string | null;
  private _username: string;
  public readonly email: Email;
  private _role: UserRole;
  private _status: AccountStatus;
  private _themePreference: ThemeMode;
  private _preferredGps: GpsAppPreference;
  private _biometricEnabled: boolean;
  public readonly lgpdAcceptedAt: string | null;
  public readonly createdAt: string;

  private constructor(props: UserAccountProps) {
    const cleanUser = props.username.trim();
    if (cleanUser.length < 2) {
      throw new Error("Nome de usuário deve ter pelo menos 2 caracteres.");
    }
    this.id = props.id;
    this._companyId = props.companyId;
    this._username = cleanUser;
    this.email = props.email;
    this._role = props.role ?? "COURIER";
    this._status = props.status ?? (this._role === "ADMIN" ? "APPROVED" : "PENDING_APPROVAL");
    this._themePreference = props.themePreference ?? "dark";
    this._preferredGps = props.preferredGps ?? "google_maps";
    this._biometricEnabled = props.biometricEnabled ?? false;
    this.lgpdAcceptedAt = props.lgpdAcceptedAt ?? null;
    this.createdAt = props.createdAt ?? new Date().toISOString();
  }

  static create(props: UserAccountProps): UserAccount {
    return new UserAccount(props);
  }

  get companyId(): string | null {
    return this._companyId;
  }
  get username(): string {
    return this._username;
  }
  get role(): UserRole {
    return this._role;
  }
  get status(): AccountStatus {
    return this._status;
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

  get isAdmin(): boolean {
    return this._role === "ADMIN";
  }

  get isApproved(): boolean {
    return this._status === "APPROVED";
  }

  get isPendingApproval(): boolean {
    return this._status === "PENDING_APPROVAL";
  }

  assignCompany(companyId: string): void {
    this._companyId = companyId;
  }

  approve(): void {
    this._status = "APPROVED";
  }

  reject(): void {
    this._status = "REJECTED";
  }

  suspend(): void {
    this._status = "SUSPENDED";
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

// Alias para compatibilidade com módulos anteriores
export { UserAccount as Courier };
