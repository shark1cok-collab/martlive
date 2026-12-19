/**
 * Exact decimal money helpers using integer cents (BigInt)
 * to avoid IEEE-754 floating-point rounding drift.
 */

export function parseToCents(input: string | number): bigint {
  const normalized = String(input).trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error(`Invalid monetary amount: ${input}`);
  }
  const [whole, frac = ''] = normalized.split('.');
  const centsStr = frac.padEnd(2, '0');
  return BigInt(whole) * 100n + BigInt(centsStr);
}

export function centsToDecimal(cents: bigint): string {
  const isNeg = cents < 0n;
  const abs = isNeg ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${isNeg ? '-' : ''}${whole}.${frac}`;
}

/**
 * Calculates expected return = initial_deposit + (initial_deposit * roi_percent / 100)
 * using integer arithmetic rounded half-up to the nearest cent.
 */
export function calculateExpectedReturn(
  depositInput: string | number,
  roiPercentInput: string | number
): string {
  const depositCents = parseToCents(depositInput);
  // Scale roi_percent to basis points * 100 (2 decimal places -> integer hundredths of a percent)
  const roiNormalized = String(roiPercentInput).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(roiNormalized)) {
    throw new Error(`Invalid ROI percent: ${roiPercentInput}`);
  }
  const [roiWhole, roiFrac = ''] = roiNormalized.split('.');
  const roiHundredths = BigInt(roiWhole) * 100n + BigInt(roiFrac.padEnd(2, '0'));

  // Profit in cents = depositCents * roiHundredths / 10000 (half-up rounding)
  const numerator = depositCents * roiHundredths + 5000n;
  const profitCents = numerator / 10000n;
  return centsToDecimal(depositCents + profitCents);
}
