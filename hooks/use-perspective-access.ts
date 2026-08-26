import { useQuery } from '@tanstack/react-query';

import { getCurrentSubscription } from '@/lib/api/subscriptions';
import { getLockedPerspective } from '@/lib/subscriptions/planPerspective';
import type { Perspective, PlanType } from '@/lib/types/api';

interface PerspectiveAccess {
  loading: boolean;
  planType: PlanType;
  /** Non-null when the plan is locked to a single perspective (Farmers/Government/NGOs/Agribusinesses). */
  lockedPerspective: Perspective | null;
}

export function usePerspectiveAccess(): PerspectiveAccess {
  const subscriptionQuery = useQuery({
    queryKey: ['subscriptions', 'current'],
    queryFn: getCurrentSubscription,
  });

  const planType = subscriptionQuery.data?.subscription?.planType ?? 'Free';

  return {
    loading: subscriptionQuery.isPending,
    planType,
    lockedPerspective: getLockedPerspective(planType),
  };
}
