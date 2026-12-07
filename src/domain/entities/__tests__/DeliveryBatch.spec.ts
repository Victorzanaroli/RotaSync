import { DeliveryBatch } from "../DeliveryBatch";
import { DeliveryStop } from "../DeliveryStop";
import { DeliveryAddress } from "../../value-objects/DeliveryAddress";
import { Coordinates } from "../../value-objects/Coordinates";
import { PaymentInfo } from "../../value-objects/PaymentInfo";
import { DIVINO_SABOR_STORE } from "../../constants/store";

describe("DeliveryBatch Aggregate Root", () => {
  const makeCustomerStop = (id: string, street: string, lat: number, lng: number) =>
    DeliveryStop.createCustomerStop({
      id,
      address: DeliveryAddress.create(street),
      coordinates: Coordinates.create(lat, lng),
      itemsSummary: ["1x Pizza Grande Calabresa c/ Catupiry", "1x Coca-Cola 2L"],
      payment: PaymentInfo.paid(),
      customerName: `Cliente ${id}`,
    });

  it("reorders stops according to optimized sequence and appends mandatory Store Return stop", () => {
    const batch = DeliveryBatch.create("batch-1", "courier-1");
    const stopA = makeCustomerStop("stop-a", "Av. Rio Branco, 200 - Centro", -21.556, -45.436);
    const stopB = makeCustomerStop("stop-b", "Rua Paraná, 120 - Jardim Andere", -21.552, -45.431);
    const stopC = makeCustomerStop("stop-c", "Av. Princesa do Sul, 900 - Rezende", -21.572, -45.442);

    batch.addStop(stopA);
    batch.addStop(stopB);
    batch.addStop(stopC);

    // OSRM determined B -> A -> C is fastest starting from Divino Sabor
    batch.applyOptimizedOrder(["stop-b", "stop-a", "stop-c"], DIVINO_SABOR_STORE.coordinates);

    expect(batch.status).toBe("IN_PROGRESS");
    expect(batch.stops).toHaveLength(4); // 3 customers + 1 mandatory store return
    expect(batch.stops[0].id).toBe("stop-b");
    expect(batch.stops[1].id).toBe("stop-a");
    expect(batch.stops[2].id).toBe("stop-c");
    expect(batch.stops[3].type).toBe("STORE_RETURN");
    expect(batch.stops[3].address.raw).toBe(DIVINO_SABOR_STORE.addressRaw);

    expect(batch.activeStop?.id).toBe("stop-b");
    expect(batch.activeProgressLabel).toBe("Entrega 1 de 3");
  });

  it("advances sequentially through customer stops and transitions to Store Return after last customer", () => {
    const batch = DeliveryBatch.create("batch-2", "courier-1");
    batch.addStop(makeCustomerStop("stop-1", "Rua A, 10 - Centro", -21.553, -45.432));
    batch.addStop(makeCustomerStop("stop-2", "Rua B, 20 - Centro", -21.555, -45.435));

    batch.applyOptimizedOrder(["stop-1", "stop-2"], DIVINO_SABOR_STORE.coordinates);

    expect(batch.activeStop?.id).toBe("stop-1");
    expect(batch.activeProgressLabel).toBe("Entrega 1 de 2");

    // Confirm Delivery 1 -> auto advances to Delivery 2
    batch.confirmActiveStop();
    expect(batch.activeStop?.id).toBe("stop-2");
    expect(batch.activeProgressLabel).toBe("Entrega 2 de 2");

    // Confirm Delivery 2 (last customer) -> auto loads Return to Divino Sabor!
    batch.confirmActiveStop();
    expect(batch.activeStop?.type).toBe("STORE_RETURN");
    expect(batch.activeProgressLabel).toBe("Retorno à Loja");
    expect(batch.status).toBe("IN_PROGRESS");

    // Confirm arrival back at Divino Sabor -> completes batch
    batch.confirmActiveStop();
    expect(batch.status).toBe("COMPLETED");
    expect(batch.activeStop).toBeNull();
  });
});
