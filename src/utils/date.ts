export function nowIso(): string {
  return new Date().toISOString();
}

export function addSeconds(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * 1000);
}

export function isExpired(date: Date | string): boolean {
  const target = typeof date === 'string' ? new Date(date) : date;
  return target.getTime() <= Date.now();
}

export function formatDurationMs(startHrTime: bigint): number {
  const diffNs = process.hrtime.bigint() - startHrTime;
  return Number((Number(diffNs) / 1_000_000).toFixed(2));
}
