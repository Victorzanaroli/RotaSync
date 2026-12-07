import { Password } from "../Password";

describe("Password (senha forte obrigatória)", () => {
  it("aceita senha com maiúscula, minúscula, número, especial e 8+ caracteres", () => {
    expect(Password.isStrong("Moto@2026")).toBe(true);
    expect(Password.create("Divino#Sabor15").value).toBe("Divino#Sabor15");
  });

  it.each([
    ["moto@2026", "maiúscula"],
    ["MOTO@2026", "minúscula"],
    ["Moto@abcd", "número"],
    ["Moto2026a", "caractere especial"],
    ["Mo@1", "mínimo de 8"],
  ])("rejeita '%s' (falta %s)", (weak, missingHint) => {
    expect(Password.isStrong(weak)).toBe(false);
    expect(() => Password.create(weak)).toThrow(new RegExp(missingHint, "i"));
  });

  it("rejeita senhas numéricas simples como 123456", () => {
    expect(() => Password.create("123456")).toThrow(/Senha fraca/);
  });

  it("informa cada regra individualmente para o checklist da tela", () => {
    const rules = Password.evaluate("Moto2026");
    expect(rules.find((r) => r.key === "special")?.met).toBe(false);
    expect(rules.filter((r) => r.met)).toHaveLength(4);
  });
});
