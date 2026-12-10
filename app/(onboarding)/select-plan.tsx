import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { initStripe, useStripe } from '@stripe/stripe-react-native';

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

// A Stripe payment the user still has to confirm, from create-intent or a pending upgrade.
interface PendingPayment {
  clientSecret: string;
  paymentIntentId: string;
  publishableKey?: string;
  // The plan being paid for, named on the pay button if the user closes the sheet.
  planType: PlanType;
}

export default function SelectPlanScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const queryClient = useQueryClient();
  // "inactive" when AuthGate sent the user here after a 402
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const [currency, setCurrency] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>('monthly');
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [paymentIntent, setPaymentIntent] = useState<PendingPayment | null>(null);
  const [paymentReady, setPaymentReady] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  // The paid plan whose upgrade or create-intent call is in flight, for its card's spinner.
  const [selectingPlan, setSelectingPlan] = useState<PlanType | null>(null);
  // The payment the sheet already opened by itself, so it opens once per payment.
  const autoPresentedFor = useRef<string | null>(null);

  const subscriptionQuery = useQuery({
    queryKey: ['subscriptions', 'current'],
    queryFn: getCurrentSubscription,
  });
  const currentSubscription = subscriptionQuery.data?.subscription;
  const hasActiveSubscription = currentSubscription?.status === 'active' || currentSubscription?.status === 'past_due';

  // AuthGate lets users stay on this screen (to change plan, or before onboarding), so the
  // screen has to leave by itself once a plan is active. Going to /chat/new lets the gate
  // send a user who hasn't onboarded yet to the onboarding form instead.
  const refreshStatus = useCallback(async () => {
    // invalidateQueries resolves after the active is-active query has refetched, so the gate
    // already sees the new status when we navigate.
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['subscriptions', 'is-active'] }),
      queryClient.invalidateQueries({ queryKey: ['subscriptions', 'current'] }),
    ]);
    const status = queryClient.getQueryData<{ isActive: boolean }>(['subscriptions', 'is-active']);
    if (status?.isActive) router.replace('/chat/new');
    return status?.isActive ?? false;
  }, [queryClient]);

  const handleCheckAgain = async () => {
    setError(null);
    setNotice(null);
    const active = await refreshStatus();
    if (!active) setNotice("We couldn't find an active plan yet. If you just paid, wait a moment and try again.");
  };

  useEffect(() => {
    if (!paymentIntent) return;
    setPaymentReady(false);
    // The key in the payment response is the source of truth, the same as on the web.
    // The build's key is only a fallback.
    const publishableKey = paymentIntent.publishableKey || STRIPE_PUBLISHABLE_KEY;
    if (!publishableKey) {
      setError('Payments are not available right now. Please try again later.');
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        await initStripe({ publishableKey, merchantIdentifier: 'merchant.com.askadza.app' });
        const { error: initError } = await initPaymentSheet({
          merchantDisplayName: 'Ask ADZA',
          paymentIntentClientSecret: paymentIntent.clientSecret,
        });
        if (cancelled) return;
        if (initError) setError(initError.message);
        else setPaymentReady(true);
      } catch (initFailure) {
        if (!cancelled) setError(describeError(initFailure));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initPaymentSheet, paymentIntent]);

  // Opens the Stripe sheet for a prepared payment: by itself once it's ready, and again from
  // the pay button if the user closed it.
  const presentPayment = useCallback(async (payment: PendingPayment) => {
    setPaymentLoading(true);
    setError(null);
    try {
      const { error: paymentError } = await presentPaymentSheet();
      if (paymentError) {
        if (paymentError.code !== 'Canceled') setError(paymentError.message);
        return;
      }
      try {
        await confirmPayment(payment.paymentIntentId);
      } catch (confirmError) {
        // Stripe has already taken the payment. The webhook usually activates the plan before
        // this fallback call, which then answers 400 "already activated". Only report a failure
        // if the subscription isn't active either, the same check the web makes.
        const current = await getCurrentSubscription().catch(() => null);
        const status = current?.subscription?.status;
        if (status !== 'active' && status !== 'past_due') throw confirmError;
      }
      setPaymentIntent(null);
      setPaymentReady(false);
      // The Stripe webhook is the source of truth and can lag a few seconds behind the payment.
      const active = await refreshStatus();
      if (!active) setNotice('Payment received. Your plan is being activated. Tap "check again" in a moment.');
    } catch (paymentError) {
      setError(describeError(paymentError));
    } finally {
      setPaymentLoading(false);
    }
  }, [presentPaymentSheet, refreshStatus]);

  useEffect(() => {
    if (!paymentReady || !paymentIntent) return;
    if (autoPresentedFor.current === paymentIntent.paymentIntentId) return;
    autoPresentedFor.current = paymentIntent.paymentIntentId;
    void presentPayment(paymentIntent);
  }, [paymentReady, paymentIntent, presentPayment]);

  const plansQuery = useQuery({
    queryKey: ['subscriptions', 'plans', currency ?? 'USD'],
    queryFn: () => getPlans(currency),
  });

  const selectFreeMutation = useMutation({
    mutationFn: () => selectPlan({ planType: 'Free' }),
    // Returning the promise keeps the Free card's spinner on until we've navigated away.
    onSuccess: () => refreshStatus(),
    onError: (err) => setError(describeError(err)),
  });

  const handleSelect = async (planType: PlanType) => {
    setError(null);
    setNotice(null);
    if (planType === 'Free') {
      selectFreeMutation.mutate();
      return;
    }
    setSelectingPlan(planType);
    try {
      if (hasActiveSubscription) {
        // Active users change plan through /payments/upgrade only. Calling create-intent as
        // well would start a second, separate payment (bug A).
        const upgrade = await upgradePlan({ planType, billingFrequency });
        if (upgrade.status === 'pending_payment' && upgrade.clientSecret && upgrade.paymentIntentId) {
          setPaymentIntent({
            clientSecret: upgrade.clientSecret,
            paymentIntentId: upgrade.paymentIntentId,
            publishableKey: upgrade.publishableKey,
            planType,
          });
          return;
        }
        // "updated": the change is already applied.
        Alert.alert('Plan changed', upgrade.message || `You're now on the ${planType} plan.`);
        await refreshStatus();
        return;
      }

      await selectPlan({ planType, billingFrequency });
      const nextPayment = await createPaymentIntent();
      if (nextPayment.requiresPayment === false || !nextPayment.clientSecret || !nextPayment.paymentIntentId) {
        await refreshStatus();
        return;
      }
      setPaymentIntent({
        clientSecret: nextPayment.clientSecret,
        paymentIntentId: nextPayment.paymentIntentId,
        publishableKey: nextPayment.publishableKey,
        planType,
      });
    } catch (paymentError) {
      setError(describeError(paymentError));
    } finally {
      setSelectingPlan(null);
    }
  };

  return (
    <Screen scroll state={plansQuery.isPending ? 'loading' : plansQuery.isError ? 'error' : 'idle'} errorMessage={plansQuery.error ? describeError(plansQuery.error) : undefined} onRetry={() => plansQuery.refetch()}>
      <BackButton />
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Choose a plan</Text>
      <Text style={[styles.body, { color: colors.icon }]}>Free starts instantly. Paid plans are securely billed through Stripe and renew until cancelled.</Text>

      {error ? <View style={styles.banner}><Banner tone="error">{error}</Banner></View> : null}
      {notice ? <View style={styles.banner}><Banner tone="info">{notice}</Banner></View> : null}
      {reason === 'inactive' && !hasActiveSubscription ? <View style={styles.banner}><Banner tone="info">{"Your plan isn't active right now. Choose a plan to keep asking questions."}</Banner></View> : null}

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
          // A paid card keeps its spinner until the sheet is ready to open.
          const loading = plan.id === 'Free' ? selectFreeMutation.isPending : selectingPlan === plan.id || (paymentIntent?.planType === plan.id && !paymentReady);
          return <PlanCard key={plan.id} plan={plan} billingFrequency={billingFrequency} loading={loading} onSelect={() => handleSelect(plan.id)} />;
        })}
      </ScrollView>
      {paymentIntent ? <Button label={paymentReady ? `Pay for ${paymentIntent.planType}` : 'Preparing secure payment…'} onPress={() => void presentPayment(paymentIntent)} loading={paymentLoading} disabled={!paymentReady} style={styles.paymentButton} /> : null}
      <Button label="I've already subscribed — check again" variant="outline" onPress={handleCheckAgain} style={styles.refresh} />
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
