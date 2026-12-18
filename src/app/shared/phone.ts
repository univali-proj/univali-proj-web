/**
 * Utilitários de telefone brasileiro compartilhados (issue #18).
 *
 * Formato normalizado: apenas dígitos, com o código do país (55) na frente,
 * ex.: "5547999999999". É o formato aceito pelo wa.me e o enviado à API.
 */

/** Remove tudo que não é dígito. Retorna '' para valores vazios/nulos. */
export function phoneDigits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

/**
 * Validação simples de telefone BR: 10 a 13 dígitos após limpar a máscara
 * (DDD + número, com ou sem o 55 do país).
 */
export function isValidBrazilianPhone(value: string | null | undefined): boolean {
  const digits = phoneDigits(value);
  return digits.length >= 10 && digits.length <= 13;
}

/**
 * Normaliza para dígitos com código do país, ou `null` se o valor não for
 * um telefone BR plausível (10–13 dígitos; 12–13 precisam começar com 55).
 */
export function normalizePhone(value: string | null | undefined): string | null {
  const digits = phoneDigits(value);
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return digits;
  }
  return null;
}

/** Link do WhatsApp (wa.me) com mensagem opcional, ou `null` sem telefone válido. */
export function whatsappLink(value: string | null | undefined, message?: string): string | null {
  const normalized = normalizePhone(value);
  if (!normalized) {
    return null;
  }
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Link `tel:` com o número normalizado, ou `null` sem telefone válido. */
export function telLink(value: string | null | undefined): string | null {
  const normalized = normalizePhone(value);
  return normalized ? `tel:+${normalized}` : null;
}

/**
 * Formata para exibição: "(47) 99999-9999" (celular) ou "(47) 3333-4444"
 * (fixo). Valores fora do padrão são devolvidos como vieram (trim), e
 * vazio/nulo vira ''.
 */
export function formatPhone(value: string | null | undefined): string {
  const normalized = normalizePhone(value);
  if (!normalized) {
    return (value ?? '').trim();
  }
  const national = normalized.slice(2);
  const ddd = national.slice(0, 2);
  const number = national.slice(2);
  const splitAt = number.length - 4;
  return `(${ddd}) ${number.slice(0, splitAt)}-${number.slice(splitAt)}`;
}
