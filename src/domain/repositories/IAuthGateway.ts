import { Courier, GpsAppPreference, ThemeMode } from "../entities/Courier";

export interface SignUpInput {
  username: string;
  email: string;
  password: string;
}

export interface SignInInput {
  identifier: string; // E-mail ou Nome de Usuário (SPEC 4.1)
  password: string;
}

export interface UpdateCourierPreferencesInput {
  courierId: string;
  themePreference?: ThemeMode;
  preferredGps?: GpsAppPreference;
  biometricEnabled?: boolean;
}

export interface IAuthGateway {
  signUp(input: SignUpInput): Promise<Courier>;
  signIn(input: SignInInput): Promise<Courier>;
  signOut(): Promise<void>;
  getCurrentCourier(): Promise<Courier | null>;
  updatePreferences(input: UpdateCourierPreferencesInput): Promise<Courier>;
  deleteAccount(courierId: string): Promise<void>;
}
