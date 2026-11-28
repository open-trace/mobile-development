import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getLockedPerspective } from '@/lib/subscriptions/planPerspective';
import type { BillingFrequency, Plan } from '@/lib/types/api';

interface PlanCardProps {
  plan: Plan;
  onSelect: () => void;
  loading?: boolean;
  storePrice?: string;
  unavailable?: boolean;
  billingFrequency?: BillingFrequency;
}

function formatPrice(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function PlanCard({ plan, onSelect, loading, storePrice, unavailable, billingFrequency = 'monthly' }: PlanCardProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const isFree = plan.id === 'Free';
  const isUnlimited = plan.usageCreditsPerMonth === null;
  const lockedPerspective = getLockedPerspective(plan.id);
  const quarterly = plan.billingOptions.find((o) => o.billingFrequency === 'quarterly');
  const yearly = plan.billingOptions.find((o) => o.billingFrequency === 'yearly');
  const selectedOption = plan.billingOptions.find((option) => option.billingFrequency === billingFrequency);
  // Monthly uses plan.localPrice; quarterly and yearly use the selected option's monthly equivalent.
  const localMonthly = billingFrequency === 'monthly' ? plan.localPrice : selectedOption?.localEquivalentMonthlyPrice ?? null;
  const localNote = (() => {
    if (isFree) return null;
    const local = plan.localPricing;
    if (local.requestedCurrency === plan.currency) return null;
    if (local.available && localMonthly?.amount != null) return `≈ ${localMonthly.currency} ${localMonthly.amount.toFixed(2)} / mo (approximate)`;
    if (local.reason === 'unsupported_currency') return "Local pricing isn't available for this currency yet.";
    if (local.reason === 'exchange_rate_unavailable') return 'Local pricing is temporarily unavailable.';
    return null;
  })();

  return (
    <Card style={styles.card}>
      <Text style={[styles.name, { color: colors.ink, fontFamily: Fonts.display }]}>{plan.name}</Text>
      <Text style={[styles.description, { color: colors.icon }]}>{plan.description}</Text>
      <Text style={[styles.credits, { color: colors.ledger, fontFamily: Fonts.mono }]}>{isUnlimited ? 'Unlimited credits' : `${plan.usageCreditsPerMonth} credits / month`}</Text>
      <Text style={[styles.price, { color: colors.ink }]}>
        {isFree ? 'Free' : storePrice ?? `${formatPrice(selectedOption?.price ?? plan.monthlyPrice)} / ${billingFrequency === 'monthly' ? 'mo' : billingFrequency === 'quarterly' ? 'quarter' : 'year'}`}
      </Text>
      {!isFree && quarterly && yearly ? <Text style={[styles.detail, { color: colors.icon }]}>Credits reset monthly regardless of billing frequency.</Text> : null}
      {localNote ? <Text style={[styles.detail, { color: colors.icon }]}>{localNote}</Text> : null}
      {lockedPerspective ? <Text style={[styles.detail, { color: colors.icon }]}>Locked to the {lockedPerspective} perspective.</Text> : null}
      {plan.features.length > 0 ? <View style={styles.features}>{plan.features.map((feature) => <Text key={feature} style={[styles.feature, { color: colors.ink }]}>� {feature}</Text>)}</View> : null}
      <Button label={isFree ? 'Start free' : unavailable ? 'Currently unavailable' : `Subscribe to ${plan.name}`} onPress={onSelect} loading={loading} disabled={unavailable} variant={isFree ? 'primary' : 'secondary'} style={styles.button} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.xs, marginBottom: Spacing.lg },
  name: { fontSize: 20, fontWeight: '700' },
  description: { fontSize: 14, lineHeight: 19 },
  credits: { fontSize: 14, marginTop: Spacing.xs },
  price: { fontSize: 22, fontWeight: '700', marginTop: Spacing.xs },
  detail: { fontSize: 13, lineHeight: 18 },
  features: { marginTop: Spacing.xs, gap: 2 },
  feature: { fontSize: 13, lineHeight: 18 },
  button: { marginTop: Spacing.md },
});