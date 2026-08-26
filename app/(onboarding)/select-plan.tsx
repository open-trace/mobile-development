import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useStripe } from '@stripe/stripe-react-native';

import { Banner } from '@/components/ui/Banner';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { PlanCard } from '@/components/billing/PlanCard';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { SUPPORTED_CURRENCIES } from '@/constants/currencies';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { describeError } from '@/lib/api/errorMessages';
import { confirmPayment, createPaymentIntent, getCurrentSubscription, getPlans, selectPlan, upgradePlan } from '@/lib/api/subscriptions';
import { STRIPE_PUBLISHABLE_KEY } from '@/lib/api/client';
import type { BillingFrequency, PlanType } from '@/lib/types/api';

export default function SelectPlanScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>('monthly');
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [paymentIntent, setPaymentIntent] = useState<Awaited<ReturnType<typeof createPaymentIntent>> | null>(null);
  const [paymentReady, setPaymentReady] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const subscriptionQuery = useQuery({
    queryKey: ['subscriptions', 'current'],
    queryFn: getCurrentSubscription,
  });
  const currentSubscription = subscriptionQuery.data?.subscription;
  const hasActiveSubscription = currentSubscription?.status === 'active' || currentSubscription?.status === 'past_due';

  const refreshStatus = () => {
    queryClient.invalidateQueries({ queryKey: ['subscriptions', 'is-active'] });
    queryClient.invalidateQueries({ queryKey: ['subscriptions', 'current'] });
  };

  useEffect(() => {
    if (!paymentIntent?.clientSecret || paymentIntent.requiresPayment === false) return;
    setPaymentReady(false);
    void initPaymentSheet({
      merchantDisplayName: 'Ask ADZA',
      paymentIntentClientSecret: paymentIntent.clientSecret,
    }).then(({ error: initError }) => {
      if (initError) setError(initError.message);
      else setPaymentReady(true);
    });
  }, [initPaymentSheet, paymentIntent]);

  const plansQuery = useQuery({
    queryKey: ['subscriptions', 'plans', currency ?? 'USD'],
    queryFn: () => getPlans(currency),
  });

  const selectFreeMutation = useMutation({
    mutationFn: () => selectPlan({ planType: 'Free' }),
    onSuccess: refreshStatus,
    onError: (err) => setError(describeError(err)),
  });

  const handleSelect = async (planType: PlanType) => {
    setError(null);
    if (planType === 'Free') {
      selectFreeMutation.mutate();
      return;
    }
    if (!STRIPE_PUBLISHABLE_KEY) {
      setError('Stripe payments are not configured for this build.');
      return;
    }
    try {
      const request = hasActiveSubscription ? upgradePlan : selectPlan;
      await request({ planType, billingFrequency });
      const nextPayment = await createPaymentIntent();
      if (nextPayment.requiresPayment === false || !nextPayment.clientSecret) {
        setPaymentIntent(null);
        setPaymentReady(false);
        refreshStatus();
      } else {
        setPaymentIntent(nextPayment);
      }
    } catch (paymentError) {
      setError(describeError(paymentError));
    }
  };

  const handlePay = async () => {
    if (!paymentReady || !paymentIntent?.paymentIntentId) return;
    setPaymentLoading(true);
    setError(null);
    try {
      const { error: paymentError } = await presentPaymentSheet();
      if (paymentError) {
        if (paymentError.code !== 'Canceled') setError(paymentError.message);
        return;
      }
      await confirmPayment(paymentIntent.paymentIntentId);
      setPaymentIntent(null);
      setPaymentReady(false);
      refreshStatus();
    } catch (paymentError) {
      setError(describeError(paymentError));
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <Screen scroll state={plansQuery.isPending ? 'loading' : plansQuery.isError ? 'error' : 'idle'} errorMessage={plansQuery.error ? describeError(plansQuery.error) : undefined} onRetry={() => plansQuery.refetch()}>
      <BackButton />
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Choose a plan</Text>
      <Text style={[styles.body, { color: colors.icon }]}>Free starts instantly. Paid plans are securely billed through Stripe and renew until cancelled.</Text>

      {error ? <View style={styles.banner}><Banner tone="error">{error}</Banner></View> : null}

      <View style={styles.currencyRow}>
        {SUPPORTED_CURRENCIES.map((code) => (
          <Button key={code} label={code} variant={currency === code || (!currency && code === 'USD') ? 'secondary' : 'outline'} onPress={() => setCurrency(code === 'USD' ? undefined : code)} style={styles.currencyButton} />
        ))}
      </View>

      <View style={styles.billingRow} accessibilityRole="radiogroup" accessibilityLabel="Billing frequency">
        {(['monthly', 'quarterly', 'yearly'] as BillingFrequency[]).map((frequency) => (
          <Button
            key={frequency}
            label={frequency.charAt(0).toUpperCase() + frequency.slice(1)}
            variant={billingFrequency === frequency ? 'secondary' : 'outline'}
            onPress={() => setBillingFrequency(frequency)}
            style={styles.billingButton}
          />
        ))}
      </View>

      <ScrollView>
        {(plansQuery.data ?? []).filter((plan) => !(hasActiveSubscription && plan.id === 'Free')).map((plan) => {
          return <PlanCard key={plan.id} plan={plan} billingFrequency={billingFrequency} loading={plan.id === 'Free' && selectFreeMutation.isPending} onSelect={() => handleSelect(plan.id)} />;
        })}
      </ScrollView>
      {paymentIntent ? <Button label={paymentReady ? 'Continue to secure payment' : 'Preparing secure payment…'} onPress={handlePay} loading={paymentLoading} disabled={!paymentReady} style={styles.paymentButton} /> : null}
      <Button label="I've already subscribed � check again" variant="outline" onPress={refreshStatus} style={styles.refresh} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21, marginTop: Spacing.sm, marginBottom: Spacing.lg },
  banner: { marginBottom: Spacing.lg },
  currencyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  currencyButton: { minHeight: 44, paddingHorizontal: Spacing.md },
  billingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  billingButton: { minHeight: 44, paddingHorizontal: Spacing.md },
  paymentButton: { marginTop: Spacing.md },
  refresh: { marginTop: Spacing.md },
});
