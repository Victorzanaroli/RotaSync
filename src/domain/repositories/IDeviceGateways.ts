import { GpsAppPreference } from "../entities/Courier";
import { DeliveryStop } from "../entities/DeliveryStop";
import { Coordinates } from "../value-objects/Coordinates";

export interface OpenExternalGpsParams {
  app: GpsAppPreference;
  addressQuery: string;
  coordinates: Coordinates | null;
  label?: string;
}

export interface INavigationLinkerGateway {
  openTurnByTurnNavigation(params: OpenExternalGpsParams): Promise<{
    openedApp: GpsAppPreference;
    usedWebFallback: boolean;
  }>;
}

export interface INotificationGateway {
  showActiveDeliverySummary(params: {
    progressLabel: string;
    stop: DeliveryStop;
  }): Promise<void>;
  dismissActiveDeliverySummary(): Promise<void>;
}

export interface ILocationGateway {
  getCurrentPosition(): Promise<Coordinates | null>;
  watchPosition(onUpdate: (coords: Coordinates) => void): Promise<() => void>;
}

export interface CapturedPhotoAsset {
  uri: string;
  width?: number;
  height?: number;
}

export interface ICameraPickerGateway {
  takePhotoWithCamera(): Promise<CapturedPhotoAsset | null>;
  pickPhotosFromGallery(): Promise<CapturedPhotoAsset[]>;
}
