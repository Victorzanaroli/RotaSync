import { Company } from "../Company";
import { DeliveryBatch } from "../DeliveryBatch";
import { DeliveryStop } from "../DeliveryStop";
import { DeliveryAddress } from "../../value-objects/DeliveryAddress";
import { Coordinates } from "../../value-objects/Coordinates";
import { PaymentInfo } from "../../value-objects/PaymentInfo";

describe("DeliveryBatch Aggregate Root (Base Dinâmica por Empresa)", () => {
  const company = Company.create({
    id: "comp-1",
    name: "Pizzaria Bella Napoli",
    businessType: "Pizzaria",
    inviteCode: "BELLA-2026",
    baseAddress: DeliveryAddress.create("Av. Brasil, 500 - Centro, Belo Horizonte - MG"),
    baseCoordinates: Coordinates.create(-19.932, -43.938),
    defaultCity: "Belo Horizonte",
    defaultState: "MG",
  });

  const makeCustomerStop = (id: string, street: string, lat: number, lng: number) =>
    DeliveryStop.createCustomerStop({
      id,
      address: DeliveryAddress.create(street, "", { city: "Belo Horizonte", state: "MG" }),
      coordinates: Coordinates.create(lat, lng),
      itemsSummary: ["1x Pizza Grande Calabresa", "1x Refrigerante 2L"],
      payment: PaymentInfo.paid(),
      customerName: `Cliente ${id}`,
    });

  it("reorders stops and appends mandatory return stop pointing to the company's configured base address", () => {
    const batch = DeliveryBatch.create("batch-1", "courier-1", company.id, "Lucas");
    const stopA = makeCustomerStop("stop-a", "Rua Pernambuco, 200", -19.936, -43.935);
    const stopB = makeCustomerStop("stop-b", "Av. Afonso Pena, 1200", -19.928, -43.939);
    const stopC = makeCustomerStop("stop-c", "Rua Bahia, 900", -19.942, -43.941);

    batch.addStop(stopA);
    batch.addStop(stopB);
    batch.addStop(stopC);

    batch.applyOptimizedOrder(["stop-b", "stop-a", "stop-c"], company.baseInfo);

    expect(batch.status).toBe("IN_PROGRESS");
    expect(batch.stops).toHaveLength(4);
    expect(batch.stops[0].id).toBe("stop-b");
    expect(batch.stops[3].type).toBe("STORE_RETURN");
    expect(batch.stops[3].customerName).toBe("Pizzaria Bella Napoli");
    expect(batch.stops[3].address.raw).toBe("Av. Brasil, 500 - Centro, Belo Horizonte - MG");
    expect(batch.activeProgressLabel).toBe("Entrega 1 de 3");
  });

  it("advances sequentially through customer stops and transitions to Base Return after last customer", () => {
    const batch = DeliveryBatch.create("batch-2", "courier-1", company.id, "Lucas");
    batch.addStop(makeCustomerStop("stop-1", "Rua A, 10", -19.933, -43.937));
    batch.addStop(makeCustomerStop("stop-2", "Rua B, 20", -19.935, -43.936));

    batch.applyOptimizedOrder(["stop-1", "stop-2"], company.baseInfo);

    expect(batch.activeStop?.id).toBe("stop-1");
    expect(batch.activeProgressLabel).toBe("Entrega 1 de 2");

    batch.confirmActiveStop();
    expect(batch.activeStop?.id).toBe("stop-2");
    expect(batch.activeProgressLabel).toBe("Entrega 2 de 2");

    batch.confirmActiveStop();
    expect(batch.activeStop?.type).toBe("STORE_RETURN");
    expect(batch.activeProgressLabel).toBe("Retorno à Base");
    expect(batch.status).toBe("IN_PROGRESS");

    batch.confirmActiveStop();
    expect(batch.status).toBe("COMPLETED");
    expect(batch.activeStop).toBeNull();
  });
});
