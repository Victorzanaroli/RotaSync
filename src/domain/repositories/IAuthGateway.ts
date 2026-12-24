import { BusinessSegment, Company } from "../entities/Company";
import { GpsAppPreference, ThemeMode, UserAccount } from "../entities/UserAccount";
import { Coordinates } from "../value-objects/Coordinates";

export interface RegisterCompanyAdminInput {
  companyName: string;
  businessType: BusinessSegment;
  baseAddressRaw: string;
  baseCoordinates: Coordinates;
  defaultCity: string;
  defaultState: string;
  username: string;
  email: string;
  password: string;
  lgpdAccepted: boolean;
}

export interface RegisterCourierRequestInput {
  companyInviteCode: string;
  username: string;
  email: string;
  password: string;
  lgpdAccepted: boolean;
}

export interface AdminCreateCourierInput {
  companyId: string;
  username: string;
  email: string;
  password: string;
}

export interface SignInInput {
  identifier: string; // E-mail ou Nome de Usuário
  password: string;
}

export interface UpdateCourierPreferencesInput {
  courierId: string;
  themePreference?: ThemeMode;
  preferredGps?: GpsAppPreference;
  biometricEnabled?: boolean;
}

export interface LgpdPersonalDataExport {
  exportedAt: string;
  user: {
    id: string;
    username: string;
    email: string;
    role: string;
    status: string;
    lgpdAcceptedAt: string | null;
    createdAt: string;
  };
  company: {
    id: string;
    name: string;
    baseAddress: string;
  } | null;
  batchesCount: number;
  note: string;
}

export interface IAuthGateway {
  registerCompanyAdmin(
    input: RegisterCompanyAdminInput
  ): Promise<{ user: UserAccount; company: Company }>;
  registerCourierRequest(
    input: RegisterCourierRequestInput
  ): Promise<{ user: UserAccount; company: Company }>;
  adminCreateCourier(input: AdminCreateCourierInput): Promise<UserAccount>;
  signIn(input: SignInInput): Promise<UserAccount>;
  signOut(): Promise<void>;
  getCurrentCourier(): Promise<UserAccount | null>;
  updatePreferences(input: UpdateCourierPreferencesInput): Promise<UserAccount>;
  deleteAccount(courierId: string): Promise<void>;
  exportPersonalData(courierId: string): Promise<LgpdPersonalDataExport>;
}
