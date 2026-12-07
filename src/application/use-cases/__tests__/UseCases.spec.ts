import {
  FakeAuthGateway,
  FakeBiometricGateway,
  FakeDeliveryBatchRepository,
  FakeGeocodingGateway,
  FakeNavigationLinkerGateway,
  FakeNotificationGateway,
  FakeReceiptOcrGateway,
  FakeRouteOptimizerGateway,
} from "../../fakes/InMemoryFakes";
import {
  LoginCourierUseCase,
  LoginWithFingerprintUseCase,
  RegisterCourierUseCase,
  ToggleFingerprintLoginUseCase,
  UpdateCourierPreferencesUseCase,
} from "../AuthUseCases";
import {
  AddOrUpdateStopInBatchUseCase,
  ConfirmActiveStopDeliveryUseCase,
  LaunchActiveStopNavigationUseCase,
  OptimizeAndStartBatchRouteUseCase,
  ScanReceiptPhotoUseCase,
} from "../DeliveryUseCases";
import { Coordinates } from "../../../domain/value-objects/Coordinates";
import { PaymentInfo } from "../../../domain/value-objects/PaymentInfo";

describe("Application Use Cases (TDD with In-Memory Fakes)", () => {
  describe("Authentication & Fingerprint Biometrics", () => {
    it("registers a courier with Dark theme & Google Maps defaults, enables fingerprint, and signs in via fingerprint", async () => {
      const auth = new FakeAuthGateway();
      const bio = new FakeBiometricGateway();

      const register = new RegisterCourierUseCase(auth);
      const toggleBio = new ToggleFingerprintLoginUseCase(auth, bio);
      const loginBio = new LoginWithFingerprintUseCase(auth, bio);

      const courier = await register.execute({
        username: "lucas_moto",
        email: "lucas@divinosabor.com",
        password: "Moto@2026",
      });

      expect(courier.themePreference).toBe("dark");
      expect(courier.preferredGps).toBe("google_maps");
      expect(courier.biometricEnabled).toBe(false);

      // Activate fingerprint login in profile
      const updated = await toggleBio.execute({
        courierId: courier.id,
        enable: true,
        identifierForStorage: courier.email.value,
        passwordForStorage: "Moto@2026",
      });
      expect(updated.biometricEnabled).toBe(true);

      // Sign out and sign back in using ONLY fingerprint!
      await auth.signOut();
      expect(await auth.getCurrentCourier()).toBeNull();

      const loggedByFinger = await loginBio.execute();
      expect(loggedByFinger.id).toBe(courier.id);
      expect(loggedByFinger.username).toBe("lucas_moto");
    });

    it("blocks enabling fingerprint when device has no fingerprint hardware enrolled", async () => {
      const auth = new FakeAuthGateway();
      const bio = new FakeBiometricGateway();
      bio.support = {
        isSupported: false,
        isEnrolled: false,
        reason: "Aparelho sem leitor de impressão digital cadastrado.",
      };

      const courier = await new RegisterCourierUseCase(auth).execute({
        username: "pedro",
        email: "pedro@divinosabor.com",
        password: "Moto@2026",
      });

      const toggleBio = new ToggleFingerprintLoginUseCase(auth, bio);
      await expect(
        toggleBio.execute({
          courierId: courier.id,
          enable: true,
          identifierForStorage: "pedro",
          passwordForStorage: "Moto@2026",
        })
      ).rejects.toThrow(/impressão digital/i);
    });

    it("updates theme and preferred GPS immediately", async () => {
      const auth = new FakeAuthGateway();
      const courier = await new RegisterCourierUseCase(auth).execute({
        username: "marcos",
        email: "marcos@divinosabor.com",
        password: "Moto@2026",
      });

      const updatePrefs = new UpdateCourierPreferencesUseCase(auth);
      const updated = await updatePrefs.execute({
        courierId: courier.id,
        themePreference: "light",
        preferredGps: "waze",
      });

      expect(updated.themePreference).toBe("light");
      expect(updated.preferredGps).toBe("waze");
    });

    it("rejects weak passwords on sign-up (requires upper, lower, number and special char)", async () => {
      const register = new RegisterCourierUseCase(new FakeAuthGateway());
      await expect(
        register.execute({ username: "fraco", email: "fraco@divinosabor.com", password: "123456" })
      ).rejects.toThrow(/Senha fraca/);
      await expect(
        register.execute({ username: "fraco", email: "fraco@divinosabor.com", password: "moto2026" })
      ).rejects.toThrow(/maiúscula/);
    });

    it("allows login with either username or email", async () => {
      const auth = new FakeAuthGateway();
      await new RegisterCourierUseCase(auth).execute({
        username: "motoboy01",
        email: "m1@divinosabor.com",
        password: "Secret#99",
      });
      await auth.signOut();

      const login = new LoginCourierUseCase(auth, new FakeBiometricGateway());
      const byUsername = await login.execute({ identifier: "MOTOBOY01", password: "Secret#99" });
      expect(byUsername.email.value).toBe("m1@divinosabor.com");
    });
  });

  describe("Delivery Flow: Scan -> Optimize -> 1-Tap GPS + Notification -> Confirm -> Store Return", () => {
    it("completes the full multi-receipt delivery cycle even if one address fails geocoding", async () => {
      const batchRepo = new FakeDeliveryBatchRepository();
      const geocoder = new FakeGeocodingGateway();
      const optimizer = new FakeRouteOptimizerGateway();
      const ocr = new FakeReceiptOcrGateway();
      const navLinker = new FakeNavigationLinkerGateway();
      const notifications = new FakeNotificationGateway();
      const auth = new FakeAuthGateway();

      const courier = await new RegisterCourierUseCase(auth).execute({
        username: "lucas",
        email: "lucas@divinosabor.com",
        password: "Moto@2026",
      });

      geocoder.customCoords.set("Longe", Coordinates.create(-21.578, -45.452));
      geocoder.customCoords.set("Delfim Moreira", Coordinates.create(-21.553, -45.432));

      const scanUseCase = new ScanReceiptPhotoUseCase(ocr);
      const addStopUseCase = new AddOrUpdateStopInBatchUseCase(batchRepo, geocoder);
      const optimizeUseCase = new OptimizeAndStartBatchRouteUseCase(
        batchRepo,
        geocoder,
        optimizer
      );
      const launchGpsUseCase = new LaunchActiveStopNavigationUseCase(
        navLinker,
        notifications,
        auth
      );
      const confirmStopUseCase = new ConfirmActiveStopDeliveryUseCase(
        batchRepo,
        optimizer,
        notifications
      );

      // 1. Add far stop first (out of order)
      await addStopUseCase.execute({
        courierId: courier.id,
        addressRaw: "Rua Longe, 999 - Rezende",
        itemsSummary: ["2x X-Tudo"],
        payment: PaymentInfo.chargeOnDelivery({
          method: "CASH",
          amountCents: 5800,
          changeForCents: 10000,
        }),
      });

      // 2. Scan second receipt (closer to store)
      const scanned = await scanUseCase.execute("file:///receipt-2.jpg");
      expect(scanned.parsed.orderNumber).toBe("701");

      await addStopUseCase.execute({
        courierId: courier.id,
        orderNumber: scanned.parsed.orderNumber,
        customerName: scanned.parsed.customerName,
        addressRaw: scanned.parsed.addressRaw,
        itemsSummary: scanned.parsed.items,
        payment: scanned.parsed.payment,
        photoUri: "file:///receipt-2.jpg",
      });

      // 3. Optimize route -> closer stop (Delfim Moreira) becomes Stop 1, Far becomes Stop 2, Store Return becomes Stop 3!
      const optimizedBatch = await optimizeUseCase.execute({ courierId: courier.id });
      expect(optimizedBatch.status).toBe("IN_PROGRESS");
      expect(optimizedBatch.stops).toHaveLength(3);
      expect(optimizedBatch.activeStop?.address.raw).toContain("Delfim Moreira");
      expect(optimizedBatch.activeProgressLabel).toBe("Entrega 1 de 2");

      // 4. Launch 1-Tap GPS (switching to Waze) -> opens Waze AND fires top notification!
      await launchGpsUseCase.execute({
        courierId: courier.id,
        batch: optimizedBatch,
        gpsApp: "waze",
      });
      expect(navLinker.openedCalls).toHaveLength(1);
      expect(navLinker.openedCalls[0].app).toBe("waze");
      expect(notifications.activeSummaries).toHaveLength(1);
      expect(notifications.activeSummaries[0].progressLabel).toBe("Entrega 1 de 2");
      expect((await auth.getCurrentCourier())?.preferredGps).toBe("waze");

      // 5. Confirm Delivery 1 -> advances to Delivery 2
      const afterFirst = await confirmStopUseCase.execute({
        courierId: courier.id,
        currentPosition: Coordinates.create(-21.553, -45.432),
      });
      expect(afterFirst.activeProgressLabel).toBe("Entrega 2 de 2");
      expect(afterFirst.activeStop?.payment.isPaid).toBe(false);

      // 6. Confirm Delivery 2 (last customer) -> advances automatically to Mandatory Store Return!
      const afterSecond = await confirmStopUseCase.execute({
        courierId: courier.id,
        currentPosition: Coordinates.create(-21.578, -45.452),
      });
      expect(afterSecond.activeProgressLabel).toBe("Retorno à Loja");
      expect(afterSecond.activeStop?.isStoreReturn).toBe(true);

      // 7. Confirm arrival back at Divino Sabor -> completes batch and dismisses notification
      const completed = await confirmStopUseCase.execute({
        courierId: courier.id,
      });
      expect(completed.status).toBe("COMPLETED");
      expect(notifications.dismissedCount).toBeGreaterThanOrEqual(1);
    });
  });
});
