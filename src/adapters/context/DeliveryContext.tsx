import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { makeAppContainer } from "../../application/factories/makeAppUseCases";
import { UpsertStopInput } from "../../application/use-cases/DeliveryUseCases";
import { GpsAppPreference } from "../../domain/entities/Courier";
import { DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { OcrExtractionResult } from "../../domain/repositories/IReceiptOcrGateway";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { useAuth } from "./AuthContext";

export interface ScannedDraftPayload {
  photoUri?: string;
  extraction?: OcrExtractionResult;
}

export interface DeliveryContextData {
  batch: DeliveryBatch | null;
  isLoadingBatch: boolean;
  isProcessingOcr: boolean;
  isOptimizingRoute: boolean;
  ocrProgressText: string | null;
  pendingDraft: ScannedDraftPayload | null;
  setPendingDraft: (draft: ScannedDraftPayload | null) => void;
  reloadBatch: () => Promise<void>;
  captureSingleReceiptFromCamera: () => Promise<ScannedDraftPayload | null>;
  importMultipleReceiptsFromGallery: () => Promise<{
    addedAutomatically: number;
    needsManualReviewDraft: ScannedDraftPayload | null;
  }>;
  saveStop: (
    input: Omit<UpsertStopInput, "courierId" | "company" | "courierName">
  ) => Promise<void>;
  removeStop: (stopId: string) => Promise<void>;
  optimizeAndStartRoute: (currentPosition?: Coordinates | null) => Promise<DeliveryBatch>;
  publishLiveLocation: (coords: Coordinates) => Promise<void>;
  launchExternalNavigation: (gpsApp?: GpsAppPreference) => Promise<void>;
  confirmCurrentStop: (currentPosition?: Coordinates | null) => Promise<DeliveryBatch>;
  resetBatch: () => Promise<void>;
}

const DeliveryContext = createContext<DeliveryContextData | null>(null);

export function DeliveryProvider({ children }: { children: React.ReactNode }) {
  const container = useMemo(() => makeAppContainer(), []);
  const { courier, company, updatePreferredGps } = useAuth();

  const [batch, setBatch] = useState<DeliveryBatch | null>(null);
  const [isLoadingBatch, setIsLoadingBatch] = useState(false);
  const [isProcessingOcr, setIsProcessingOcr] = useState(false);
  const [isOptimizingRoute, setIsOptimizingRoute] = useState(false);
  const [ocrProgressText, setOcrProgressText] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<ScannedDraftPayload | null>(null);

  const cloneBatchState = useCallback((b: DeliveryBatch) => {
    setBatch(
      DeliveryBatch.restore({
        id: b.id,
        companyId: b.companyId,
        courierId: b.courierId,
        courierName: b.courierName,
        status: b.status,
        stops: [...b.stops],
        routePolyline: [...b.routePolyline],
        totalDistanceKm: b.totalDistanceKm,
        totalDurationMinutes: b.totalDurationMinutes,
        createdAt: b.createdAt,
        completedAt: b.completedAt,
      })
    );
  }, []);

  const reloadBatch = useCallback(async () => {
    if (!courier || !company || courier.isAdmin || !courier.isApproved) {
      setBatch(null);
      return;
    }
    setIsLoadingBatch(true);
    try {
      const loaded = await container.deliveryUseCases.getOrCreateActiveBatch.execute({
        courierId: courier.id,
        companyId: company.id,
        courierName: courier.username,
      });
      cloneBatchState(loaded);
    } finally {
      setIsLoadingBatch(false);
    }
  }, [container, courier, company, cloneBatchState]);

  useEffect(() => {
    reloadBatch();
  }, [reloadBatch]);

  const captureSingleReceiptFromCamera =
    useCallback(async (): Promise<ScannedDraftPayload | null> => {
      const photo = await container.gateways.cameraPickerGateway.takePhotoWithCamera();
      if (!photo) return null;

      setIsProcessingOcr(true);
      setOcrProgressText("Analisando notinha com IA...");
      try {
        const extraction = await container.deliveryUseCases.scanReceiptPhoto.execute(
          photo.uri
        );
        const draft: ScannedDraftPayload = { photoUri: photo.uri, extraction };
        setPendingDraft(draft);
        return draft;
      } finally {
        setIsProcessingOcr(false);
        setOcrProgressText(null);
      }
    }, [container]);

  const importMultipleReceiptsFromGallery = useCallback(async () => {
    if (!courier || !company) {
      return { addedAutomatically: 0, needsManualReviewDraft: null };
    }
    const photos = await container.gateways.cameraPickerGateway.pickPhotosFromGallery();
    if (photos.length === 0) {
      return { addedAutomatically: 0, needsManualReviewDraft: null };
    }

    setIsProcessingOcr(true);
    let addedCount = 0;
    let manualReview: ScannedDraftPayload | null = null;

    try {
      for (let i = 0; i < photos.length; i++) {
        setOcrProgressText(`Analisando notinha ${i + 1} de ${photos.length}...`);
        const photo = photos[i];
        const extraction = await container.deliveryUseCases.scanReceiptPhoto.execute(
          photo.uri
        );

        if (extraction.parsed.addressRaw.trim().length >= 4) {
          const updated = await container.deliveryUseCases.addOrUpdateStop.execute({
            courierId: courier.id,
            courierName: courier.username,
            company,
            orderNumber: extraction.parsed.orderNumber,
            customerName: extraction.parsed.customerName,
            addressRaw: extraction.parsed.addressRaw,
            complement: extraction.parsed.complement,
            itemsSummary:
              extraction.parsed.items.length > 0
                ? extraction.parsed.items
                : ["Itens conforme foto da notinha"],
            notes: extraction.parsed.notes,
            payment: extraction.parsed.payment,
            photoUri: photo.uri,
          });
          cloneBatchState(updated);
          addedCount += 1;
        } else if (!manualReview) {
          manualReview = { photoUri: photo.uri, extraction };
        }
      }

      if (manualReview) {
        setPendingDraft(manualReview);
      }
      return { addedAutomatically: addedCount, needsManualReviewDraft: manualReview };
    } finally {
      setIsProcessingOcr(false);
      setOcrProgressText(null);
    }
  }, [container, courier, company, cloneBatchState]);

  const saveStop = useCallback(
    async (input: Omit<UpsertStopInput, "courierId" | "company" | "courierName">) => {
      if (!courier || !company) return;
      const updated = await container.deliveryUseCases.addOrUpdateStop.execute({
        ...input,
        courierId: courier.id,
        courierName: courier.username,
        company,
      });
      cloneBatchState(updated);
    },
    [container, courier, company, cloneBatchState]
  );

  const removeStop = useCallback(
    async (stopId: string) => {
      if (!courier) return;
      const updated = await container.deliveryUseCases.removeStop.execute({
        courierId: courier.id,
        stopId,
      });
      cloneBatchState(updated);
    },
    [container, courier, cloneBatchState]
  );

  const optimizeAndStartRoute = useCallback(
    async (currentPosition?: Coordinates | null) => {
      if (!courier || !company) {
        throw new Error("Empresa ou sessão inválida para iniciar a rota.");
      }
      setIsOptimizingRoute(true);
      try {
        const optimized = await container.deliveryUseCases.optimizeAndStartRoute.execute({
          courierId: courier.id,
          courierName: courier.username,
          company,
          currentPosition,
        });
        cloneBatchState(optimized);
        return optimized;
      } finally {
        setIsOptimizingRoute(false);
      }
    },
    [container, courier, company, cloneBatchState]
  );

  const publishLiveLocation = useCallback(
    async (coords: Coordinates) => {
      if (!courier || !company || !batch) return;
      await container.deliveryUseCases.publishLiveLocation
        .execute({
          courierId: courier.id,
          companyId: company.id,
          courierName: courier.username,
          batch,
          coordinates: coords,
        })
        .catch(() => undefined);
    },
    [container, courier, company, batch]
  );

  const launchExternalNavigation = useCallback(
    async (gpsApp?: GpsAppPreference) => {
      if (!courier || !company || !batch) return;
      const chosenGps = gpsApp ?? courier.preferredGps;
      if (chosenGps !== courier.preferredGps) {
        await updatePreferredGps(chosenGps);
      }
      await container.deliveryUseCases.launchNavigation.execute({
        courierId: courier.id,
        batch,
        companyName: company.name,
        gpsApp: chosenGps,
      });
    },
    [container, courier, company, batch, updatePreferredGps]
  );

  const confirmCurrentStop = useCallback(
    async (currentPosition?: Coordinates | null) => {
      if (!courier || !company) throw new Error("Sessão inválida.");
      const updated = await container.deliveryUseCases.confirmActiveStop.execute({
        courierId: courier.id,
        companyId: company.id,
        courierName: courier.username,
        currentPosition,
      });
      cloneBatchState(updated);

      if (updated.status === "COMPLETED") {
        const fresh = await container.deliveryUseCases.getOrCreateActiveBatch.execute({
          courierId: courier.id,
          companyId: company.id,
          courierName: courier.username,
        });
        cloneBatchState(fresh);
      }
      return updated;
    },
    [container, courier, company, cloneBatchState]
  );

  const resetBatch = useCallback(async () => {
    if (!courier || !company || !batch) return;
    const fresh = await container.deliveryUseCases.cancelActiveBatch.execute({
      courierId: courier.id,
      companyId: company.id,
      courierName: courier.username,
      batchId: batch.id,
    });
    cloneBatchState(fresh);
  }, [container, courier, company, batch, cloneBatchState]);

  const value = useMemo<DeliveryContextData>(
    () => ({
      batch,
      isLoadingBatch,
      isProcessingOcr,
      isOptimizingRoute,
      ocrProgressText,
      pendingDraft,
      setPendingDraft,
      reloadBatch,
      captureSingleReceiptFromCamera,
      importMultipleReceiptsFromGallery,
      saveStop,
      removeStop,
      optimizeAndStartRoute,
      publishLiveLocation,
      launchExternalNavigation,
      confirmCurrentStop,
      resetBatch,
    }),
    [
      batch,
      isLoadingBatch,
      isProcessingOcr,
      isOptimizingRoute,
      ocrProgressText,
      pendingDraft,
      reloadBatch,
      captureSingleReceiptFromCamera,
      importMultipleReceiptsFromGallery,
      saveStop,
      removeStop,
      optimizeAndStartRoute,
      publishLiveLocation,
      launchExternalNavigation,
      confirmCurrentStop,
      resetBatch,
    ]
  );

  return <DeliveryContext.Provider value={value}>{children}</DeliveryContext.Provider>;
}

export function useDeliveryBatch(): DeliveryContextData {
  const ctx = useContext(DeliveryContext);
  if (!ctx) {
    throw new Error("useDeliveryBatch deve ser usado dentro de um DeliveryProvider.");
  }
  return ctx;
}
