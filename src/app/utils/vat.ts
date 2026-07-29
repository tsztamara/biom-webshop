const VAT_RATE = 0.27;
const VAT_DIVISOR = 1 + VAT_RATE;

export function netFromGross(gross: number): number {
  if (!gross) return 0;

  return Math.round(gross / VAT_DIVISOR);
}

export function vatFromGross(gross: number): number {
  if (!gross) return 0;

  return gross - netFromGross(gross);
}
