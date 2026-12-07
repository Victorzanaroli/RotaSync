import { Email } from "../Email";
import { Coordinates } from "../Coordinates";
import { DeliveryAddress } from "../DeliveryAddress";
import { PaymentInfo } from "../PaymentInfo";

describe("Domain Value Objects", () => {
  describe("Email", () => {
    it("normalizes and creates a valid email", () => {
      const email = Email.create("  Lucas.Motoboy@DivinoSabor.com.br ");
      expect(email.value).toBe("lucas.motoboy@divinosabor.com.br");
    });

    it("throws on invalid email format", () => {
      expect(() => Email.create("")).toThrow("E-mail inválido");
      expect(() => Email.create("sem-arroba.com")).toThrow("E-mail inválido");
    });
  });

  describe("Coordinates", () => {
    it("creates valid coordinates and calculates Haversine distance in Varginha", () => {
      const store = Coordinates.create(-21.5516, -45.4308);
      const client = Coordinates.create(-21.5582, -45.4395);

      const distanceKm = store.distanceToKm(client);
      expect(distanceKm).toBeGreaterThan(0.8);
      expect(distanceKm).toBeLessThan(2.0);
    });

    it("rejects out-of-range latitude or longitude", () => {
      expect(() => Coordinates.create(-95, -45)).toThrow("Latitude inválida");
      expect(() => Coordinates.create(-21, 190)).toThrow("Longitude inválida");
    });
  });

  describe("DeliveryAddress", () => {
    it("automatically prioritizes Varginha - MG when city is omitted on the receipt", () => {
      const addr = DeliveryAddress.create("Rua Presidente Antônio Carlos, 450 - Centro");
      expect(addr.raw).toBe("Rua Presidente Antônio Carlos, 450 - Centro");
      expect(addr.geocodingQuery).toContain("Varginha");
      expect(addr.geocodingQuery).toContain("MG");
    });

    it("does not duplicate Varginha when already present in the address", () => {
      const addr = DeliveryAddress.create("Rua Noruega, 310 - Jardim Andere, Varginha - MG");
      const matches = addr.geocodingQuery.match(/varginha/gi) ?? [];
      expect(matches.length).toBe(1);
    });

    it("throws when address is too short or empty", () => {
      expect(() => DeliveryAddress.create("   ")).toThrow("Endereço obrigatório");
    });
  });

  describe("PaymentInfo", () => {
    it("displays ONLY 'PAGO' without showing amount when already paid (SPEC 4.2.3)", () => {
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
