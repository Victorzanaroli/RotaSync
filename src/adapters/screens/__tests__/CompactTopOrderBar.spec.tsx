import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { DeliveryStop } from "../../../domain/entities/DeliveryStop";
import { DeliveryAddress } from "../../../domain/value-objects/DeliveryAddress";
import { PaymentInfo } from "../../../domain/value-objects/PaymentInfo";
import { CompactTopOrderBar } from "../../../ui/CompactTopOrderBar";
import { DARK_THEME_COLORS } from "../../../ui/theme/colors";

jest.mock("@expo/vector-icons", () => ({
  Ionicons: "Ionicons",
}));

describe("CompactTopOrderBar UI (SPEC 4.4.1)", () => {
  it("starts collapsed showing progress, address and payment badge, and expands order items on 1 tap", async () => {
    const unpaidStop = DeliveryStop.createCustomerStop({
      id: "stop-ui-1",
      orderNumber: "910",
      customerName: "Juliana Alves",
      address: DeliveryAddress.create("Rua Presidente Antônio Carlos, 320 - Centro"),
      itemsSummary: [
        "1x Pizza Grande Frango c/ Catupiry",
        "1x Coca-Cola 2L Gelada",
      ],
      notes: "Portão lateral preto",
      payment: PaymentInfo.chargeOnDelivery({
        method: "CASH",
        amountCents: 7400,
        changeForCents: 10000,
      }),
    });

    const { getByText, getByTestId, queryByText } = await render(
      <CompactTopOrderBar
        stop={unpaidStop}
        progressLabel="Entrega 1 de 3"
        colors={DARK_THEME_COLORS}
        onBackPress={jest.fn()}
      />
    );

    // Estado recolhido (padrão): exibe parada, nome do cliente, endereço, status de pagamento e prévia dos itens
    expect(getByText("Entrega 1 de 3")).toBeTruthy();
    expect(getByText("Juliana Alves")).toBeTruthy();
    expect(getByText(/Rua Presidente Antônio Carlos, 320/)).toBeTruthy();
    expect(getByText("COBRAR • Dinheiro • R$ 74,00")).toBeTruthy();
    expect(getByTestId("collapsed-items-preview")).toBeTruthy();
    expect(queryByText("Portão lateral preto")).toBeNull();

    // 1 toque para expandir detalhes completos (itens, observações e troco)
    await fireEvent.press(getByTestId("toggle-order-details-btn"));

    expect(getByText("1x Pizza Grande Frango c/ Catupiry")).toBeTruthy();
    expect(getByText("1x Coca-Cola 2L Gelada")).toBeTruthy();
    expect(getByText("Portão lateral preto")).toBeTruthy();
    expect(getByText(/Troco p\/ R\$ 100,00/)).toBeTruthy();
  });
});
