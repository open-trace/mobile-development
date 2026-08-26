import type { PlanType, Perspective } from '@/lib/types/api';

const SINGLE_PERSPECTIVE_PLANS: Partial<Record<PlanType, Perspective>> = {
  Farmers: 'Farmers',
  Government: 'Government',
  NGOs: 'NGOs',
  Agribusinesses: 'Agribusinesses',
};

/**
 * Free and Integrated can query any perspective; the other four plans are simply named after
 * the one perspective they're locked to — confirmed against the live /subscriptions/plans
 * response, which has no separate "singlePerspective" field (see docs/api.md).
 */
export function getLockedPerspective(planType: PlanType): Perspective | null {
  return SINGLE_PERSPECTIVE_PLANS[planType] ?? null;
}
