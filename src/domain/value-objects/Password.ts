export type PasswordRuleKey = "length" | "uppercase" | "lowercase" | "number" | "special";

export interface PasswordRuleCheck {
  key: PasswordRuleKey;
  label: string;
  met: boolean;
}

/**
 * Senha forte obrigatória no cadastro:
 * mínimo de 8 caracteres, com letra maiúscula, minúscula, número e caractere especial.
 */
export class Password {
  static readonly MIN_LENGTH = 8;

  private constructor(public readonly value: string) {}

  static evaluate(raw: string): PasswordRuleCheck[] {
    const value = raw ?? "";
    return [
      {
        key: "length",
        label: `Mínimo de ${Password.MIN_LENGTH} caracteres`,
        met: value.length >= Password.MIN_LENGTH,
      },
      { key: "uppercase", label: "Uma letra maiúscula (A-Z)", met: /[A-Z]/.test(value) },
      { key: "lowercase", label: "Uma letra minúscula (a-z)", met: /[a-z]/.test(value) },
      { key: "number", label: "Um número (0-9)", met: /[0-9]/.test(value) },
      {
        key: "special",
        label: "Um caractere especial (ex.: @ # $ ! %)",
        met: /[^A-Za-z0-9\s]/.test(value),
      },
    ];
  }

  static isStrong(raw: string): boolean {
    return Password.evaluate(raw).every((rule) => rule.met);
  }

  static create(raw: string): Password {
    const missing = Password.evaluate(raw).filter((rule) => !rule.met);
    if (missing.length > 0) {
      throw new Error(
        `Senha fraca. Falta: ${missing.map((rule) => rule.label.toLowerCase()).join(", ")}.`
      );
    }
    return new Password(raw);
  }
}
