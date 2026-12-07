import { ThermalReceiptParser } from "../ThermalReceiptParser";
import { RouteFallbackOptimizer } from "../RouteFallbackOptimizer";
import { Coordinates } from "../../value-objects/Coordinates";
import { DIVINO_SABOR_STORE } from "../../constants/store";

describe("Domain Services", () => {
  describe("ThermalReceiptParser", () => {
    it("extracts address, detailed items and PAID status from an online-paid receipt", () => {
      const rawText = `
        DIVINO SABOR LANCHONETE E PIZZARIA
        PEDIDO #482
        Cliente: Mariana Costa
        End: Rua Santa Cruz, 845 - Centro
        --------------------------------
        1x Pizza GG Meio Frango Catupiry / Meio Calabresa (Borda Cheddar)
        1x X-Tudo Especial (Obs: Sem cebola)
        1x Guaraná Antarctica 2L
        --------------------------------
        PAGAMENTO: PAGO ONLINE (PIX)
        TOTAL: R$ 94,00
      `;

      const parsed = ThermalReceiptParser.parse(rawText);

      expect(parsed.orderNumber).toBe("482");
      expect(parsed.customerName).toBe("Mariana Costa");
      expect(parsed.addressRaw).toContain("Rua Santa Cruz, 845");
      expect(parsed.items.length).toBeGreaterThanOrEqual(3);
      expect(parsed.payment.isPaid).toBe(true);
      expect(parsed.payment.badgeLabel).toBe("PAGO");
    });

    it("extracts CHARGE status, payment method, total and change from unpaid cash receipt", () => {
      const rawText = `
        DIVINO SABOR - ENTREGA
        Pedido: 519
        Cliente: João Pedro
        Endereço: Av. Benjamin Constant, 620 - Vila Pinto
        2x X-Bacon Artesanal
        1x Batata Frita G c/ Bacon
        1x Coca-Cola Lata 350ml
        Forma Pagto: DINHEIRO (COBRAR NA ENTREGA)
        Total a pagar: R$ 64,50
        Troco para: R$ 100,00
      `;

      const parsed = ThermalReceiptParser.parse(rawText);

      expect(parsed.orderNumber).toBe("519");
      expect(parsed.addressRaw).toContain("Av. Benjamin Constant, 620");
      expect(parsed.payment.isPaid).toBe(false);
      expect(parsed.payment.method).toBe("CASH");
      expect(parsed.payment.amountCents).toBe(6450);
      expect(parsed.payment.changeForCents).toBe(10000);
      expect(parsed.payment.detailLabel).toContain("Troco p/ R$ 100,00");
    });
  });

  describe("RouteFallbackOptimizer", () => {
    it("orders stops in shortest round-trip starting and ending at Divino Sabor", () => {
      const origin = DIVINO_SABOR_STORE.coordinates; // -21.5516, -45.4308
      const points = [
        { id: "far", coordinates: Coordinates.create(-21.5800, -45.4550) },
        { id: "near", coordinates: Coordinates.create(-21.5522, -45.4315) },
        { id: "mid", coordinates: Coordinates.create(-21.5610, -45.4390) },
      ];

      const orderedIds = RouteFallbackOptimizer.optimizeOrder(origin, points);
      expect(orderedIds[0]).toBe("near");
    });
  });
});
