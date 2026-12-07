import { useEffect, useMemo, useState } from "react";
import { makeAppContainer } from "../../application/factories/makeAppUseCases";
import { Coordinates } from "../../domain/value-objects/Coordinates";

export function useCourierLocation(enabled: boolean) {
  const container = useMemo(() => makeAppContainer(), []);
  const [location, setLocation] = useState<Coordinates | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    (async () => {
      const initial = await container.gateways.locationGateway.getCurrentPosition();
      if (mounted && initial) {
        setLocation(initial);
      }

      const stopWatching = await container.gateways.locationGateway.watchPosition((coords) => {
        if (mounted) {
          setLocation(coords);
        }
      });

      if (mounted) {
        unsubscribe = stopWatching;
      } else {
        stopWatching();
      }
    })();

    return () => {
      mounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [enabled, container]);

  return location;
}
