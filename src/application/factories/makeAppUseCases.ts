import { ExpoBiometricGateway } from "../../adapters/gateways/ExpoBiometricGateway";
import { ExpoCameraPickerGateway } from "../../adapters/gateways/ExpoCameraPickerGateway";
import { ExpoLocationGateway } from "../../adapters/gateways/ExpoLocationGateway";
import { ExpoNavigationLinkerGateway } from "../../adapters/gateways/ExpoNavigationLinkerGateway";
import { ExpoNotificationGateway } from "../../adapters/gateways/ExpoNotificationGateway";
import { HybridAuthGateway } from "../../infra/auth/HybridAuthGateway";
import { SqliteDeliveryBatchRepository } from "../../infra/db/SqliteDeliveryBatchRepository";
import { FreeReceiptOcrGateway } from "../../infra/ocr/FreeReceiptOcrGateway";
import { NominatimGeocodingGateway } from "../../infra/routing/NominatimGeocodingGateway";
import { OsrmRouteOptimizerGateway } from "../../infra/routing/OsrmRouteOptimizerGateway";
import {
  DeleteCourierAccountUseCase,
  LoginCourierUseCase,
  LoginWithFingerprintUseCase,
  LogoutCourierUseCase,
  RegisterCourierUseCase,
  ToggleFingerprintLoginUseCase,
  UpdateCourierPreferencesUseCase,
} from "../use-cases/AuthUseCases";
import {
  AddOrUpdateStopInBatchUseCase,
  CancelActiveBatchUseCase,
  ConfirmActiveStopDeliveryUseCase,
  GetOrCreateActiveBatchUseCase,
  LaunchActiveStopNavigationUseCase,
  OptimizeAndStartBatchRouteUseCase,
  RemoveStopFromBatchUseCase,
  ScanReceiptPhotoUseCase,
} from "../use-cases/DeliveryUseCases";

// Singletons de Infraestrutura / Gateways centralizados na Factory (agent-mobile.md 3.2)
const authGateway = new HybridAuthGateway();
const biometricGateway = new ExpoBiometricGateway();
const batchRepository = new SqliteDeliveryBatchRepository();
const geocodingGateway = new NominatimGeocodingGateway();
const routeOptimizerGateway = new OsrmRouteOptimizerGateway();
const receiptOcrGateway = new FreeReceiptOcrGateway();
const navigationLinkerGateway = new ExpoNavigationLinkerGateway();
const notificationGateway = new ExpoNotificationGateway();
const locationGateway = new ExpoLocationGateway();
const cameraPickerGateway = new ExpoCameraPickerGateway();

export function makeAppContainer() {
  return {
    gateways: {
      authGateway,
      biometricGateway,
      batchRepository,
      locationGateway,
      cameraPickerGateway,
    },
    authUseCases: {
      registerCourier: new RegisterCourierUseCase(authGateway),
      loginCourier: new LoginCourierUseCase(authGateway, biometricGateway),
      loginWithFingerprint: new LoginWithFingerprintUseCase(authGateway, biometricGateway),
      toggleFingerprintLogin: new ToggleFingerprintLoginUseCase(authGateway, biometricGateway),
      updatePreferences: new UpdateCourierPreferencesUseCase(authGateway),
      logoutCourier: new LogoutCourierUseCase(authGateway, notificationGateway),
      deleteAccount: new DeleteCourierAccountUseCase(
        authGateway,
        biometricGateway,
        notificationGateway
      ),
    },
    deliveryUseCases: {
      getOrCreateActiveBatch: new GetOrCreateActiveBatchUseCase(batchRepository),
      scanReceiptPhoto: new ScanReceiptPhotoUseCase(receiptOcrGateway),
      addOrUpdateStop: new AddOrUpdateStopInBatchUseCase(batchRepository, geocodingGateway),
      removeStop: new RemoveStopFromBatchUseCase(batchRepository),
      optimizeAndStartRoute: new OptimizeAndStartBatchRouteUseCase(
        batchRepository,
        geocodingGateway,
        routeOptimizerGateway
      ),
      launchNavigation: new LaunchActiveStopNavigationUseCase(
        navigationLinkerGateway,
        notificationGateway,
        authGateway
      ),
      confirmActiveStop: new ConfirmActiveStopDeliveryUseCase(
        batchRepository,
        routeOptimizerGateway,
        notificationGateway
      ),
      cancelActiveBatch: new CancelActiveBatchUseCase(batchRepository, notificationGateway),
    },
  };
}

export type AppContainer = ReturnType<typeof makeAppUseCases>;
export const makeAppUseCases = makeAppContainer;
