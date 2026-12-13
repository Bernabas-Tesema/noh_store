import { StoreSettings } from './types';

export async function hashPassword(plain: string): Promise<string> {
  const salted = `nuha_store_v1::${plain}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for restricted non-secure contexts
  let hash = 0;
  for (let i = 0; i < salted.length; i += 1) {
    hash = (hash << 5) - hash + salted.charCodeAt(i);
    hash |= 0;
  }
  return `fallback_${Math.abs(hash).toString(16)}`;
}

export async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  const candidate = await hashPassword(plain);
  return candidate === storedHash;
}

export function formatEtbOnly(amountUsd: number, settings: StoreSettings): string {
  const converted = Math.round(amountUsd * settings.exchangeRateEtb);
  return `${converted.toLocaleString()} ETB`;
}

export function formatUsdOnly(amountUsd: number): string {
  return `$${amountUsd.toLocaleString(undefined, {
    minimumFractionDigits: amountUsd % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPrimaryPrice(amountUsd: number, settings: StoreSettings): string {
  return settings.currencyCode === 'ETB'
    ? formatEtbOnly(amountUsd, settings)
    : formatUsdOnly(amountUsd);
}

export function formatSecondaryPrice(amountUsd: number, settings: StoreSettings): string {
  return settings.currencyCode === 'ETB'
    ? formatUsdOnly(amountUsd)
    : formatEtbOnly(amountUsd, settings);
}

export function formatMoney(amountUsd: number, settings: StoreSettings): string {
  const etbStr = formatEtbOnly(amountUsd, settings);
  const usdStr = formatUsdOnly(amountUsd);
  return settings.currencyCode === 'ETB'
    ? `${etbStr} / ${usdStr}`
    : `${usdStr} / ${etbStr}`;
}

export function sanitizeHref(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }
  return '#';
}
