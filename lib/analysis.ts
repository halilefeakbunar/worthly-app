import type { VerdictType } from '../types/database';

export type AnalysisResult = {
  product_name: string;
  category: string | null;
  detected_price: number | null;
  verdict: VerdictType;
  reasoning: string;
};

export type ComparisonAlternative = {
  name: string;
  price: number;
  currency: 'TRY';
  source_url: string;
  source_title: string;
};

export type ComparisonResult = {
  alternatives: ComparisonAlternative[];
  searched_at: string;
};

export function parsePrice(value: string) {
  const normalized = value.trim().replace(/\s/g, '');
  return Number(normalized.includes(',')
    ? normalized.replace(/\./g, '').replace(',', '.')
    : normalized);
}

export function parseAnalysisInputs(price: string, monthlyUses: string, lifespan: string) {
  const numericPrice = parsePrice(price);
  const numericUses = Number(monthlyUses);
  const numericLifespan = Number(lifespan);

  if (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 100_000_000 ||
    !Number.isInteger(numericUses) || numericUses <= 0 || numericUses > 10_000 ||
    !Number.isInteger(numericLifespan) || numericLifespan <= 0 || numericLifespan > 1_200) {
    return null;
  }

  return {
    price: numericPrice,
    monthlyUses: numericUses,
    lifespan: numericLifespan,
  };
}

export function isAnalysisResult(value: unknown): value is AnalysisResult {
  if (typeof value !== 'object' || value === null) return false;
  const result = value as Record<string, unknown>;
  return typeof result.product_name === 'string' &&
    result.product_name.trim().length > 0 &&
    (typeof result.category === 'string' || result.category === null) &&
    (result.detected_price === null ||
      (typeof result.detected_price === 'number' && Number.isFinite(result.detected_price) && result.detected_price > 0)) &&
    (result.verdict === 'worth_it' || result.verdict === 'reasonable' || result.verdict === 'rethink') &&
    typeof result.reasoning === 'string' &&
    result.reasoning.trim().length > 0;
}

export function isComparisonResult(value: unknown): value is ComparisonResult {
  if (typeof value !== 'object' || value === null) return false;
  const result = value as Record<string, unknown>;
  if (!Array.isArray(result.alternatives) || typeof result.searched_at !== 'string') return false;

  return result.alternatives.every((item) => {
    if (typeof item !== 'object' || item === null) return false;
    const alternative = item as Record<string, unknown>;
    return typeof alternative.name === 'string' &&
      alternative.name.trim().length > 0 &&
      typeof alternative.price === 'number' &&
      Number.isFinite(alternative.price) &&
      alternative.price > 0 &&
      alternative.currency === 'TRY' &&
      typeof alternative.source_url === 'string' &&
      alternative.source_url.startsWith('https://') &&
      typeof alternative.source_title === 'string' &&
      alternative.source_title.trim().length > 0;
  });
}

export function calculateCostPerUse(price: number, monthlyUses: number, lifespan: number) {
  return price / (monthlyUses * lifespan);
}
