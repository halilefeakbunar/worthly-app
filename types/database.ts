export type VerdictType = 'worth_it' | 'reasonable' | 'rethink';
export type ProductStatus = 'considering' | 'owned' | 'skipped' | 'deferred';

export interface Product {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  price: number;
  currency: string;
  image_url: string | null;
  estimated_uses_per_month: number;
  estimated_lifespan_months: number;
  ai_verdict: VerdictType | null;
  ai_reasoning: string | null;
  cost_per_use_estimate: number | null;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
}

export interface UsageLog {
  id: string;
  product_id: string;
  user_id: string;
  used_at: string;
  created_at: string;
}
