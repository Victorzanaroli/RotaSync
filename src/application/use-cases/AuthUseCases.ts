import { APP_PLATFORM } from "../../domain/constants/defaults";
import { BusinessSegment, Company } from "../../domain/entities/Company";
import { GpsAppPreference, ThemeMode, UserAccount } from "../../domain/entities/UserAccount";
import {
  IAuthGateway,
  LgpdPersonalDataExport,
  SignInInput,
} from "../../domain/repositories/IAuthGateway";
import { IBiometricGateway } from "../../domain/repositories/IBiometricGateway";
import { IGeocodingGateway } from "../../domain/repositories/IRoutingGateways";
import { ITelemetryRepository } from "../../domain/repositories/ITelemetryRepository";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { Email } from "../../domain/value-objects/Email";
import { Password } from "../../domain/value-objects/Password";

export interface RegisterCompanyAdminCommand {
  companyName: string;
  businessType: BusinessSegment;
  baseAddressRaw: string;
  baseCoordinates?: Coordinates | null;
  defaultCity: string;
  defaultState: string;
  username: string;
  email: string;
  password: string;
  lgpdAccepted: boolean;
}

export class RegisterCompanyAdminUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly geocodingGateway: IGeocodingGateway
  ) {}

  async execute(
    cmd: RegisterCompanyAdminCommand
  ): Promise<{ user: UserAccount; company: Company }> {
    if (!cmd.lgpdAccepted) {
      throw new Error(
        "É obrigatório ler e aceitar a Política de Privacidade (LGPD) para criar sua conta."
      );
    }
    if (cmd.companyName.trim().length < 2) {
      throw new Error("Informe o nome da sua empresa.");
    }
    if (cmd.username.trim().length < 2) {
      throw new Error("Informe um nome de usuário com pelo menos 2 caracteres.");
    }
    if (cmd.defaultCity.trim().length < 2 || cmd.defaultState.trim().length < 2) {
      throw new Error("Informe a cidade e UF padrão da empresa.");
    }

    Email.create(cmd.email);
    Password.create(cmd.password);

    const address = DeliveryAddress.create(cmd.baseAddressRaw, "", {
      city: cmd.defaultCity,
      state: cmd.defaultState,
    });

    let resolvedCoords = cmd.baseCoordinates ?? null;
    if (!resolvedCoords) {
      try {
        resolvedCoords = await this.geocodingGateway.geocode(address);
      } catch {
        resolvedCoords = null;
      }
    }

    return this.authGateway.registerCompanyAdmin({
      companyName: cmd.companyName.trim(),
      businessType: cmd.businessType,
      baseAddressRaw: address.raw,
      baseCoordinates: resolvedCoords ?? APP_PLATFORM.fallbackMapCenter,
      defaultCity: cmd.defaultCity.trim(),
      defaultState: cmd.defaultState.trim().toUpperCase(),
      username: cmd.username.trim(),
      email: cmd.email.trim(),
      password: cmd.password,
      lgpdAccepted: true,
    });
  }
}

export interface RegisterCourierRequestCommand {
  companyInviteCode: string;
  username: string;
  email: string;
  password: string;
  lgpdAccepted: boolean;
}

export class RegisterCourierRequestUseCase {
  constructor(private readonly authGateway: IAuthGateway) {}

  async execute(
    cmd: RegisterCourierRequestCommand
  ): Promise<{ user: UserAccount; company: Company }> {
    if (!cmd.lgpdAccepted) {
      throw new Error(
        "É obrigatório aceitar o Termo de Privacidade (LGPD) para solicitar cadastro."
      );
    }
    if (cmd.companyInviteCode.trim().length < 4) {
      throw new Error(
        "Informe o Código da Empresa fornecido pelo administrador da loja."
      );
    }
    if (cmd.username.trim().length < 2) {
      throw new Error("Informe um nome de usuário com pelo menos 2 caracteres.");
    }

    Email.create(cmd.email);
    Password.create(cmd.password);

    return this.authGateway.registerCourierRequest({
      companyInviteCode: cmd.companyInviteCode.trim().toUpperCase(),
      username: cmd.username.trim(),
      email: cmd.email.trim(),
      password: cmd.password,
      lgpdAccepted: true,
    });
  }
}

export class LoginCourierUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway
  ) {}

  async execute(input: SignInInput): Promise<UserAccount> {
    if (!input.identifier.trim() || !input.password) {
      throw new Error("Preencha seu e-mail (ou usuário) e a senha.");
    }

    const user = await this.authGateway.signIn({
      identifier: input.identifier.trim(),
      password: input.password,
    });

    if (user.biometricEnabled) {
      await this.biometricGateway.saveCredentials({
        courierId: user.id,
        username: user.username,
        identifier: user.email.value,
        password: input.password,
      });
    }

    return user;
  }
}

export class LoginWithFingerprintUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway
  ) {}

  async execute(): Promise<UserAccount> {
    const support = await this.biometricGateway.checkFingerprintSupport();
    if (!support.isSupported || !support.isEnrolled) {
      throw new Error(
        support.reason ??
          "Leitor de impressão digital não disponível ou nenhuma digital cadastrada no aparelho."
      );
    }

    const saved = await this.biometricGateway.getCredentials();
    if (!saved) {
      throw new Error(
        "Nenhuma conta vinculada à digital neste aparelho. Entre com senha e ative no Perfil."
      );
    }

    const authenticated = await this.biometricGateway.authenticateWithFingerprint(
      `Entrar como ${saved.username} no RotaSync`
    );

    if (!authenticated) {
      throw new Error("Autenticação por impressão digital cancelada ou não reconhecida.");
    }

    return this.authGateway.signIn({
      identifier: saved.identifier,
      password: saved.password,
    });
  }
}

export class ToggleFingerprintLoginUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway
  ) {}

  async execute(params: {
    courierId: string;
    enable: boolean;
    identifierForStorage?: string;
    passwordForStorage?: string;
  }): Promise<UserAccount> {
    if (!params.enable) {
      await this.biometricGateway.clearCredentials();
      return this.authGateway.updatePreferences({
        courierId: params.courierId,
        biometricEnabled: false,
      });
    }

    const support = await this.biometricGateway.checkFingerprintSupport();
    if (!support.isSupported || !support.isEnrolled) {
      throw new Error(
        support.reason ??
          "Este aparelho não possui leitor de impressão digital ativo ou nenhuma digital cadastrada."
      );
    }

    if (!params.identifierForStorage || !params.passwordForStorage) {
      throw new Error("Confirme sua senha atual para vincular o acesso rápido por digital.");
    }

    const verifiedUser = await this.authGateway.signIn({
      identifier: params.identifierForStorage,
      password: params.passwordForStorage,
    });

    const confirmed = await this.biometricGateway.authenticateWithFingerprint(
      "Confirme sua digital para ativar o login rápido"
    );
    if (!confirmed) {
      throw new Error("Validação da impressão digital não concluída.");
    }

    await this.biometricGateway.saveCredentials({
      courierId: verifiedUser.id,
      username: verifiedUser.username,
      identifier: verifiedUser.email.value,
      password: params.passwordForStorage,
    });

    return this.authGateway.updatePreferences({
      courierId: verifiedUser.id,
      biometricEnabled: true,
    });
  }
}

export class UpdateCourierPreferencesUseCase {
  constructor(private readonly authGateway: IAuthGateway) {}

  async execute(params: {
    courierId: string;
    themePreference?: ThemeMode;
    preferredGps?: GpsAppPreference;
  }): Promise<UserAccount> {
    return this.authGateway.updatePreferences(params);
  }
}

export class LogoutCourierUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly telemetryRepository?: ITelemetryRepository,
    private readonly notificationGateway?: { dismissActiveDeliverySummary(): Promise<void> }
  ) {}

  async execute(currentUserId?: string): Promise<void> {
    if (this.notificationGateway) {
      await this.notificationGateway.dismissActiveDeliverySummary().catch(() => undefined);
    }
    if (this.telemetryRepository && currentUserId) {
      await this.telemetryRepository.clearCourierLiveStatus(currentUserId).catch(() => undefined);
    }
    await this.authGateway.signOut();
  }
}

export class DeleteCourierAccountUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway,
    private readonly telemetryRepository?: ITelemetryRepository,
    private readonly notificationGateway?: { dismissActiveDeliverySummary(): Promise<void> }
  ) {}

  async execute(courierId: string): Promise<void> {
    if (this.notificationGateway) {
      await this.notificationGateway.dismissActiveDeliverySummary().catch(() => undefined);
    }
    if (this.telemetryRepository) {
      await this.telemetryRepository.clearCourierLiveStatus(courierId).catch(() => undefined);
    }
    await this.biometricGateway.clearCredentials();
    await this.authGateway.deleteAccount(courierId);
  }
}

export class ExportPersonalDataUseCase {
  constructor(private readonly authGateway: IAuthGateway) {}

  async execute(courierId: string): Promise<LgpdPersonalDataExport> {
    return this.authGateway.exportPersonalData(courierId);
  }
}
