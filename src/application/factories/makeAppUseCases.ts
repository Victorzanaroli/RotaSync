import { ExpoBiometricGateway } from "../../adapters/gateways/ExpoBiometricGateway";
import { ExpoCameraPickerGateway } from "../../adapters/gateways/ExpoCameraPickerGateway";
import { ExpoLocationGateway } from "../../adapters/gateways/ExpoLocationGateway";
import { ExpoNavigationLinkerGateway } from "../../adapters/gateways/ExpoNavigationLinkerGateway";
import { ExpoNotificationGateway } from "../../adapters/gateways/ExpoNotificationGateway";
import { HybridAuthGateway } from "../../infra/auth/HybridAuthGateway";
import { HybridCompanyRepository } from "../../infra/company/HybridCompanyRepository";
import { SqliteDeliveryBatchRepository } from "../../infra/db/SqliteDeliveryBatchRepository";
import { FreeReceiptOcrGateway } from "../../infra/ocr/FreeReceiptOcrGateway";
import { NominatimGeocodingGateway } from "../../infra/routing/NominatimGeocodingGateway";
import { OsrmRouteOptimizerGateway } from "../../infra/routing/OsrmRouteOptimizerGateway";
import { HybridTelemetryRepository } from "../../infra/telemetry/HybridTelemetryRepository";
import {
  AdminCreateCourierUseCase,
  GetAdminDashboardUseCase,
  UpdateCompanyBaseSettingsUseCase,
  UpdateCourierAccountStatusUseCase,
} from "../use-cases/AdminUseCases";
import {
  DeleteCourierAccountUseCase,
  ExportPersonalDataUseCase,
  LoginCourierUseCase,
  LoginWithFingerprintUseCase,
  LogoutCourierUseCase,
  RegisterCompanyAdminUseCase,
  RegisterCourierRequestUseCase,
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
  PublishCourierLiveLocationUseCase,
  RemoveStopFromBatchUseCase,
  ScanReceiptPhotoUseCase,
} from "../use-cases/DeliveryUseCases";

const companyRepository = new HybridCompanyRepository();
const authGateway = new HybridAuthGateway(companyRepository);
const biometricGateway = new ExpoBiometricGateway();
const batchRepository = new SqliteDeliveryBatchRepository();
const telemetryRepository = new HybridTelemetryRepository();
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
      companyRepository,
      biometricGateway,
      batchRepository,
      telemetryRepository,
      geocodingGateway,
      locationGateway,
      cameraPickerGateway,
    },
    authUseCases: {
      registerCompanyAdmin: new RegisterCompanyAdminUseCase(authGateway, geocodingGateway),
      registerCourierRequest: new RegisterCourierRequestUseCase(authGateway),
      loginCourier: new LoginCourierUseCase(authGateway, biometricGateway),
      loginWithFingerprint: new LoginWithFingerprintUseCase(authGateway, biometricGateway),
      toggleFingerprintLogin: new ToggleFingerprintLoginUseCase(authGateway, biometricGateway),
      updatePreferences: new UpdateCourierPreferencesUseCase(authGateway),
      logoutCourier: new LogoutCourierUseCase(
        authGateway,
        telemetryRepository,
        notificationGateway
      ),
      deleteAccount: new DeleteCourierAccountUseCase(
        authGateway,
        biometricGateway,
        telemetryRepository,
        notificationGateway
      ),
      exportPersonalData: new ExportPersonalDataUseCase(authGateway),
    },
    adminUseCases: {
      getDashboard: new GetAdminDashboardUseCase(
        companyRepository,
        batchRepository,
        telemetryRepository
      ),
      updateCourierStatus: new UpdateCourierAccountStatusUseCase(companyRepository),
      createCourier: new AdminCreateCourierUseCase(authGateway),
      updateCompanyBase: new UpdateCompanyBaseSettingsUseCase(
        companyRepository,
        geocodingGateway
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
        routeOptimizerGateway,
        telemetryRepository
      ),
      publishLiveLocation: new PublishCourierLiveLocationUseCase(telemetryRepository),
      launchNavigation: new LaunchActiveStopNavigationUseCase(
        navigationLinkerGateway,
        notificationGateway,
        authGateway
      ),
      confirmActiveStop: new ConfirmActiveStopDeliveryUseCase(
        batchRepository,
        routeOptimizerGateway,
        notificationGateway,
        telemetryRepository
      ),
      cancelActiveBatch: new CancelActiveBatchUseCase(
        batchRepository,
        notificationGateway,
        telemetryRepository
      ),
    },
  };
}

export type AppContainer = ReturnType<typeof makeAppContainer>;
export const makeAppUseCases = makeAppContainer;
