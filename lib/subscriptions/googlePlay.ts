import type { PlanType } from '@/lib/types/api';

/**
 * Create these subscription product IDs in Play Console before testing.
 * Keep this mapping and the backend's product-ID allow-list in sync.
 */
export const GOOGLE_PLAY_PRODUCT_IDS: Record<Exclude<PlanType, 'Free'>, string> = {
  Farmers: 'askadza.farmers',
  Government: 'askadza.government',
  NGOs: 'askadza.ngos',
  Agribusinesses: 'askadza.agribusinesses',
  Integrated: 'askadza.integrated',
};

export const GOOGLE_PLAY_SUBSCRIPTION_IDS = Object.values(GOOGLE_PLAY_PRODUCT_IDS);

export function googlePlayProductIdForPlan(planType: PlanType): string | null {
  return planType === 'Free' ? null : GOOGLE_PLAY_PRODUCT_IDS[planType];
}