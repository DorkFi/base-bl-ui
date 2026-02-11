export type HealthBucket = 'LIQUIDATABLE' | 'AT_RISK' | 'HEALTHY';

export function bucketHealthFactor(hf: number): HealthBucket {
  if (hf < 1) return 'LIQUIDATABLE';
  if (hf < 1.2) return 'AT_RISK';
  return 'HEALTHY';
}

export function healthLabel(bucket: HealthBucket) {
  switch (bucket) {
    case 'LIQUIDATABLE':
      return 'Liquidatable';
    case 'AT_RISK':
      return 'At risk';
    default:
      return 'Healthy';
  }
}

export function healthClass(bucket: HealthBucket) {
  switch (bucket) {
    case 'LIQUIDATABLE':
      return 'text-red-300';
    case 'AT_RISK':
      return 'text-amber-300';
    default:
      return 'text-emerald-300';
  }
}
