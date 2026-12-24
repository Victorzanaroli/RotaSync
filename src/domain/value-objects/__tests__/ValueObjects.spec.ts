import { Email } from "../Email";
import { Coordinates } from "../Coordinates";
import { DeliveryAddress } from "../DeliveryAddress";
import { PaymentInfo } from "../PaymentInfo";

describe("Domain Value Objects", () => {
  describe("Email", () => {
    it("normalizes and creates a valid email", () => {
      const email = Email.create("  Lucas.Motoboy@RotaSync.com.br ");
      expect(email.value).toBe("lucas.motoboy@rotasync.com.br");
    });

    it("throws on invalid email format", () => {
      expect(() => Email.create("")).toThrow("E-mail inválido");
      expect(() => Email.create("sem-arroba.com")).toThrow("E-mail inválido");
    });
  });

  describe("Coordinates", () => {
    it("creates valid coordinates and calculates Haversine distance", () => {
      const base = Coordinates.create(-21.5516, -45.4308);
      const client = Coordinates.create(-21.5582, -45.4395);

      const distanceKm = base.distanceToKm(client);
      expect(distanceKm).toBeGreaterThan(0.8);
      expect(distanceKm).toBeLessThan(2.0);
    });

    it("rejects out-of-range latitude or longitude", () => {
      expect(() => Coordinates.create(-95, -45)).toThrow("Latitude inválida");
      expect(() => Coordinates.create(-21, 190)).toThrow("Longitude inválida");
    });
  });

  describe("DeliveryAddress (Multiempresa / Qualquer Cidade)", () => {
    it("prioritizes the company's configured city and state dynamically", () => {
      const addrSp = DeliveryAddress.create("Av. Paulista, 1000 - Bela Vista", "", {
        city: "São Paulo",
        state: "SP",
      });
      expect(addrSp.geocodingQuery).toContain("São Paulo");
      expect(addrSp.geocodingQuery).toContain("SP");

      const addrMg = DeliveryAddress.create("Rua Presidente Antônio Carlos, 450 - Centro", "", {
        city: "Varginha",
        state: "MG",
      });
      expect(addrMg.geocodingQuery).toContain("Varginha");
      expect(addrMg.geocodingQuery).toContain("MG");
    });

    it("does not duplicate city when already present in the address", () => {
      const addr = DeliveryAddress.create(
        "Rua Noruega, 310 - Jardim Andere, Varginha - MG",
        "",
        { city: "Varginha", state: "MG" }
      );
      const matches = addr.geocodingQuery.match(/varginha/gi) ?? [];
      expect(matches.length).toBe(1);
    });

    it("throws when address is too short or empty", () => {
      expect(() => DeliveryAddress.create("   ")).toThrow("Endereço obrigatório");
    });
  });

  describe("PaymentInfo", () => {
    it("displays ONLY 'PAGO' without showing amount when already paid", () => {
      const paid = PaymentInfo.paid();
      expect(paid.isPaid).toBe(true);
      expect(paid.badgeLabel).toBe("PAGO");
      expect(paid.detailLabel).toBe("Pedido já está pago");
      expect(paid.badgeLabel).not.toContain("R$");
    });

    it("highlights payment method, value and change when NOT paid", () => {
      const unpaidCash = PaymentInfo.chargeOnDelivery({
        method: "CASH",
        amountCents: 6850,
        changeForCents: 10000,
      });

      expect(unpaidCash.isPaid).toBe(false);
      expect(unpaidCash.badgeLabel).toContain("COBRAR");
      expect(unpaidCash.badgeLabel).toContain("R$ 68,50");
      expect(unpaidCash.detailLabel).toContain("Dinheiro");
      expect(unpaidCash.detailLabel).toContain("Troco p/ R$ 100,00");
    });

    it("handles unpaid card order even when total amount was not printed clearly", () => {
      const unpaidCard = PaymentInfo.chargeOnDelivery({
        method: "CARD",
      });

      expect(unpaidCard.isPaid).toBe(false);
      expect(unpaidCard.badgeLabel).toBe("COBRAR • Cartão");
    });
  });
});
