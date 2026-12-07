import { Courier, GpsAppPreference, ThemeMode } from "../../domain/entities/Courier";
import { IAuthGateway, SignInInput, SignUpInput } from "../../domain/repositories/IAuthGateway";
import { IBiometricGateway } from "../../domain/repositories/IBiometricGateway";
import { Password } from "../../domain/value-objects/Password";

export class RegisterCourierUseCase {
  constructor(private readonly authGateway: IAuthGateway) {}

  async execute(input: SignUpInput): Promise<Courier> {
    if (!input.username || input.username.trim().length < 2) {
      throw new Error("Informe um nome de usuário com pelo menos 2 caracteres.");
    }
    Password.create(input.password);
    return this.authGateway.signUp({
      username: input.username.trim(),
      email: input.email.trim(),
      password: input.password,
    });
  }
}

export class LoginCourierUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway
  ) {}

  async execute(input: SignInInput): Promise<Courier> {
    if (!input.identifier.trim() || !input.password) {
      throw new Error("Preencha seu e-mail (ou usuário) e a senha.");
    }

    const courier = await this.authGateway.signIn({
      identifier: input.identifier.trim(),
      password: input.password,
    });

    // Se o entregador já tem biometria ativa no perfil, mantém o cofre sincronizado com a senha atual
    if (courier.biometricEnabled) {
      await this.biometricGateway.saveCredentials({
        courierId: courier.id,
        username: courier.username,
        identifier: courier.email.value,
        password: input.password,
      });
    }

    return courier;
  }
}

export class LoginWithFingerprintUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway
  ) {}

  async execute(): Promise<Courier> {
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
  }): Promise<Courier> {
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

    // Valida a senha antes de gravar no SecureStore
    const verifiedCourier = await this.authGateway.signIn({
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
      courierId: verifiedCourier.id,
      username: verifiedCourier.username,
      identifier: verifiedCourier.email.value,
      password: params.passwordForStorage,
    });

    return this.authGateway.updatePreferences({
      courierId: verifiedCourier.id,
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
  }): Promise<Courier> {
    return this.authGateway.updatePreferences(params);
  }
}

export class LogoutCourierUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly notificationGateway?: { dismissActiveDeliverySummary(): Promise<void> }
  ) {}

  async execute(): Promise<void> {
    if (this.notificationGateway) {
      await this.notificationGateway.dismissActiveDeliverySummary();
    }
    await this.authGateway.signOut();
  }
}

export class DeleteCourierAccountUseCase {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly biometricGateway: IBiometricGateway,
    private readonly notificationGateway?: { dismissActiveDeliverySummary(): Promise<void> }
  ) {}

  async execute(courierId: string): Promise<void> {
    if (this.notificationGateway) {
      await this.notificationGateway.dismissActiveDeliverySummary();
    }
    await this.biometricGateway.clearCredentials();
    await this.authGateway.deleteAccount(courierId);
  }
}
