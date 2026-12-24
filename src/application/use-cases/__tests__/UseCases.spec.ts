import {
  FakeAuthGateway,
  FakeBiometricGateway,
  FakeCompanyRepository,
  FakeDeliveryBatchRepository,
  FakeGeocodingGateway,
  FakeMultiTenantStore,
  FakeNavigationLinkerGateway,
  FakeNotificationGateway,
  FakeReceiptOcrGateway,
  FakeRouteOptimizerGateway,
  FakeTelemetryRepository,
} from "../../fakes/InMemoryFakes";
import {
  AdminCreateCourierUseCase,
  GetAdminDashboardUseCase,
  UpdateCompanyBaseSettingsUseCase,
  UpdateCourierAccountStatusUseCase,
} from "../AdminUseCases";
import {
  LoginWithFingerprintUseCase,
  RegisterCompanyAdminUseCase,
  RegisterCourierRequestUseCase,
  ToggleFingerprintLoginUseCase,
} from "../AuthUseCases";
import {
  AddOrUpdateStopInBatchUseCase,
  ConfirmActiveStopDeliveryUseCase,
  LaunchActiveStopNavigationUseCase,
  OptimizeAndStartBatchRouteUseCase,
  PublishCourierLiveLocationUseCase,
  ScanReceiptPhotoUseCase,
} from "../DeliveryUseCases";
import { Coordinates } from "../../../domain/value-objects/Coordinates";
import { PaymentInfo } from "../../../domain/value-objects/PaymentInfo";

describe("RotaSync v2 Multi-Tenant Use Cases (Admin + Courier + LGPD)", () => {
  it("enforces strong password and explicit LGPD consent during company and courier onboarding", async () => {
    const store = new FakeMultiTenantStore();
    const auth = new FakeAuthGateway(store);
    const geocoder = new FakeGeocodingGateway();
    const registerAdmin = new RegisterCompanyAdminUseCase(auth, geocoder);

    await expect(
      registerAdmin.execute({
        companyName: "Divino Sabor",
        businessType: "Pizzaria",
        baseAddressRaw: "Rua Noruega, 310 - Jardim Andere",
        defaultCity: "Varginha",
        defaultState: "MG",
        username: "admin_divino",
        email: "adm@divinosabor.com",
        password: "Rota@2026",
        lgpdAccepted: false,
      })
    ).rejects.toThrow(/LGPD/i);

    await expect(
      registerAdmin.execute({
        companyName: "Divino Sabor",
        businessType: "Pizzaria",
        baseAddressRaw: "Rua Noruega, 310 - Jardim Andere",
        defaultCity: "Varginha",
        defaultState: "MG",
        username: "admin_divino",
        email: "adm@divinosabor.com",
        password: "123456",
        lgpdAccepted: true,
      })
    ).rejects.toThrow(/Senha fraca/i);
  });

  it("supports full Admin approval workflow, dynamic base address, live telemetry during route, and LGPD cleanup on completion", async () => {
    const store = new FakeMultiTenantStore();
    const auth = new FakeAuthGateway(store);
    const companyRepo = new FakeCompanyRepository(store);
    const batchRepo = new FakeDeliveryBatchRepository();
    const telemetryRepo = new FakeTelemetryRepository();
    const geocoder = new FakeGeocodingGateway();
    const optimizer = new FakeRouteOptimizerGateway();
    const ocr = new FakeReceiptOcrGateway();
    const navLinker = new FakeNavigationLinkerGateway();
    const notifications = new FakeNotificationGateway();
    const bio = new FakeBiometricGateway();

    // 1. Admin cria a empresa com endereço base selecionado no onboarding
    const { user: admin, company } = await new RegisterCompanyAdminUseCase(
      auth,
      geocoder
    ).execute({
      companyName: "Divino Sabor",
      businessType: "Pizzaria",
      baseAddressRaw: "Rua Noruega, 310 - Jardim Andere",
      baseCoordinates: Coordinates.create(-21.5516, -45.4308),
      defaultCity: "Varginha",
      defaultState: "MG",
      username: "gestor_loja",
      email: "gestor@divinosabor.com",
      password: "Admin@2026",
      lgpdAccepted: true,
    });

    expect(admin.isAdmin).toBe(true);
    expect(admin.isApproved).toBe(true);

    // 2. Motoboy solicita cadastro usando o código da empresa -> entra como PENDING_APPROVAL
    const { user: courier } = await new RegisterCourierRequestUseCase(auth).execute({
      companyInviteCode: company.inviteCode,
      username: "lucas_moto",
      email: "lucas@divinosabor.com",
      password: "Moto@2026",
      lgpdAccepted: true,
    });
    expect(courier.isPendingApproval).toBe(true);

    // 3. ADM vê a solicitação pendente, aprova o entregador e também cadastra um 2º entregador direto
    const getDashboard = new GetAdminDashboardUseCase(
      companyRepo,
      batchRepo,
      telemetryRepo
    );
    const beforeApprove = await getDashboard.execute(company.id);
    expect(beforeApprove.pendingCouriers).toHaveLength(1);

    await new UpdateCourierAccountStatusUseCase(companyRepo).execute({
      companyId: company.id,
      courierId: courier.id,
      status: "APPROVED",
    });
    expect(courier.isApproved).toBe(true);

    const directCourier = await new AdminCreateCourierUseCase(auth).execute({
      companyId: company.id,
      username: "rafael_moto",
      email: "rafael@divinosabor.com",
      password: "Moto#2026",
    });
    expect(directCourier.isApproved).toBe(true);

    // 4. ADM muda o endereço base para outra unidade/rua e a rota usa o novo endereço automaticamente!
    const updatedCompany = await new UpdateCompanyBaseSettingsUseCase(
      companyRepo,
      geocoder
    ).execute({
      companyId: company.id,
      name: "Divino Sabor Unidade Centro",
      businessType: "Pizzaria",
      baseAddressRaw: "Av. Rio Branco, 100 - Centro",
      baseCoordinates: Coordinates.create(-21.556, -45.436),
      defaultCity: "Varginha",
      defaultState: "MG",
    });
    expect(updatedCompany.baseAddress.raw).toBe("Av. Rio Branco, 100 - Centro");

    // 5. Motoboy escaneia notinha, otimiza rota (saindo e retornando à nova base) e publica telemetria ao vivo
    const scanned = await new ScanReceiptPhotoUseCase(ocr).execute("file:///nota-1.jpg");
    await new AddOrUpdateStopInBatchUseCase(batchRepo, geocoder).execute({
      courierId: courier.id,
      courierName: courier.username,
      company: updatedCompany,
      orderNumber: scanned.parsed.orderNumber,
      customerName: scanned.parsed.customerName,
      addressRaw: scanned.parsed.addressRaw,
      itemsSummary: scanned.parsed.items,
      payment: PaymentInfo.chargeOnDelivery({
        method: "CASH",
        amountCents: 6800,
        changeForCents: 10000,
      }),
    });

    const startedBatch = await new OptimizeAndStartBatchRouteUseCase(
      batchRepo,
      geocoder,
      optimizer,
      telemetryRepo
    ).execute({
      courierId: courier.id,
      courierName: courier.username,
      company: updatedCompany,
    });

    expect(startedBatch.stops).toHaveLength(2); // 1 entrega + 1 retorno à base configurada
    expect(startedBatch.stops[1].address.raw).toBe("Av. Rio Branco, 100 - Centro");

    // Atualiza posição GPS ao vivo durante a rota
    await new PublishCourierLiveLocationUseCase(telemetryRepo).execute({
      courierId: courier.id,
      companyId: updatedCompany.id,
      courierName: courier.username,
      batch: startedBatch,
      coordinates: Coordinates.create(-21.554, -45.434),
    });

    // ADM acompanha ao vivo no painel: 1 motoboy em rota + 1 pedido saindo + R$ 68,00 a cobrar
    const liveDash = await getDashboard.execute(updatedCompany.id);
    expect(liveDash.liveCouriers).toHaveLength(1);
    expect(liveDash.overview.activeRoutesCount).toBe(1);
    expect(liveDash.overview.activeAmountToChargeCents).toBe(6800);

    // 6. Motoboy abre Google Maps (1 toque) + confirma entrega + confirma retorno à base
    await new LaunchActiveStopNavigationUseCase(navLinker, notifications, auth).execute({
      courierId: courier.id,
      batch: startedBatch,
      companyName: updatedCompany.name,
      gpsApp: "google_maps",
    });
    expect(navLinker.openedCalls[0].app).toBe("google_maps");

    const confirmStop = new ConfirmActiveStopDeliveryUseCase(
      batchRepo,
      optimizer,
      notifications,
      telemetryRepo
    );
    const afterCustomer = await confirmStop.execute({
      courierId: courier.id,
      companyId: updatedCompany.id,
      courierName: courier.username,
      currentPosition: Coordinates.create(-21.553, -45.432),
    });
    expect(afterCustomer.activeProgressLabel).toBe("Retorno à Base");

    const afterReturn = await confirmStop.execute({
      courierId: courier.id,
      companyId: updatedCompany.id,
      courierName: courier.username,
    });
    expect(afterReturn.status).toBe("COMPLETED");

    // Regra LGPD verificada: ao finalizar a rota, o GPS ao vivo do motoboy é limpo automaticamente!
    const afterDash = await getDashboard.execute(updatedCompany.id);
    expect(afterDash.liveCouriers).toHaveLength(0);
    expect(afterDash.overview.deliveriesToday).toBe(1);

    // Biometria digital continua funcionando com senha forte
    await new ToggleFingerprintLoginUseCase(auth, bio).execute({
      courierId: courier.id,
      enable: true,
      identifierForStorage: courier.email.value,
      passwordForStorage: "Moto@2026",
    });
    await auth.signOut();
    const bioLogged = await new LoginWithFingerprintUseCase(auth, bio).execute();
    expect(bioLogged.id).toBe(courier.id);
  });
});
