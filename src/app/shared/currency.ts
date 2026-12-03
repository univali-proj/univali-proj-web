export function parseReais(value: string): bigint | null {
  const input = value.trim();
  let normalized = input;
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(input)) {
    normalized = input.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+(?:[,.]\d{1,2})?$/.test(input)) {
    normalized = input.replace(',', '.');
  } else {
    return null;
  }

  const [whole, fraction = ''] = normalized.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function formatReais(cents: bigint): string {
  const whole = new Intl.NumberFormat('pt-BR').format(cents / 100n);
  return `R$ ${whole},${String(cents % 100n).padStart(2, '0')}`;
}

export function priceInputValue(cents: bigint): string {
  return `${cents / 100n},${String(cents % 100n).padStart(2, '0')}`;
}
