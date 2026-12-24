import { useCallback, useEffect, useMemo, useState } from "react";
import { makeAppContainer } from "../../application/factories/makeAppUseCases";
import { AdminDashboardSnapshot } from "../../application/use-cases/AdminUseCases";
import { BusinessSegment } from "../../domain/entities/Company";
import { AccountStatus } from "../../domain/entities/UserAccount";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { useAuth } from "../context/AuthContext";

export function useAdminDashboard() {
  const container = useMemo(() => makeAppContainer(), []);
  const { courier, company, refreshSessionAndCompany } = useAuth();

  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const companyId = courier?.companyId ?? company?.id ?? null;

  const reload = useCallback(async () => {
    if (!companyId) {
      setIsLoading(false);
      return;
    }
    try {
      setError(null);
      const data = await container.adminUseCases.getDashboard.execute(companyId);
      setSnapshot(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível atualizar o painel."
      );
    } finally {
      setIsLoading(false);
    }
  }, [container, companyId]);

  useEffect(() => {
    reload();
    const interval = setInterval(() => {
      reload();
    }, 15000);
    return () => clearInterval(interval);
  }, [reload]);

  const setCourierStatus = useCallback(
    async (courierId: string, status: AccountStatus) => {
      if (!companyId) return;
      await container.adminUseCases.updateCourierStatus.execute({
        companyId,
        courierId,
        status,
      });
      await reload();
    },
    [container, companyId, reload]
  );

  const createCourier = useCallback(
    async (params: { username: string; email: string; password: string }) => {
      if (!companyId) throw new Error("Empresa não identificada.");
      await container.adminUseCases.createCourier.execute({
        companyId,
        ...params,
      });
      await reload();
    },
    [container, companyId, reload]
  );

  const updateCompanyBase = useCallback(
    async (params: {
      name: string;
      businessType: BusinessSegment;
      baseAddressRaw: string;
      baseCoordinates?: Coordinates | null;
      defaultCity: string;
      defaultState: string;
    }) => {
      if (!companyId) throw new Error("Empresa não identificada.");
      await container.adminUseCases.updateCompanyBase.execute({
        companyId,
        ...params,
      });
      await refreshSessionAndCompany();
      await reload();
    },
    [container, companyId, refreshSessionAndCompany, reload]
  );

  return {
    snapshot,
    isLoading,
    error,
    reload,
    setCourierStatus,
    createCourier,
    updateCompanyBase,
  };
}
