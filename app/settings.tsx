import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { describeError } from '@/lib/api/errorMessages';
import { cancelSubscription, getCurrentSubscription } from '@/lib/api/subscriptions';
import { getSettings, updateSettings } from '@/lib/api/users';
import { googlePlayProductIdForPlan } from '@/lib/subscriptions/googlePlay';
import { useSession } from '@/lib/auth/SessionContext';

export default function SettingsScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { user, logout } = useSession();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const [settings, setSettings] = useState<Awaited<ReturnType<typeof getSettings>> | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const subscriptionQuery = useQuery({
    queryKey: ['subscriptions', 'current'],
    queryFn: getCurrentSubscription,
  });

  const subscription = subscriptionQuery.data?.subscription;

  useEffect(() => {
    getSettings().then(setSettings).catch((error) => setSettingsError(describeError(error)));
  }, []);

  const saveSettings = async (patch: Parameters<typeof updateSettings>[0]) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      setSettings(await updateSettings(patch));
      setSettingsError(null);
    } catch (error) {
      setSettings(settings);
      setSettingsError(describeError(error));
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    setSettingsError(null);
    try {
      await cancelSubscription();
      await queryClient.invalidateQueries({ queryKey: ['subscriptions', 'current'] });
      await queryClient.invalidateQueries({ queryKey: ['subscriptions', 'is-active'] });
    } catch (error) {
      setSettingsError(describeError(error));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Settings' }} />
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Settings</Text>

      <Card style={styles.card}>
        <Text style={[styles.sectionLabel, { color: colors.icon }]}>Account</Text>
        {user ? (
          <>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.icon }]}>Name</Text>
              <Text style={[styles.value, { color: colors.ink }]}>{user.name || '—'}</Text>
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.icon }]}>Email</Text>
              <Text style={[styles.value, { color: colors.ink }]}>{user.email || '—'}</Text>
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.icon }]}>Country</Text>
              <Text style={[styles.value, { color: colors.ink }]}>{user.country || 'Not set'}</Text>
            </View>
            {(user.profession ?? user.role) ? (
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, { color: colors.icon }]}>Role / Profession</Text>
                <Text style={[styles.value, { color: colors.ink }]}>{user.profession ?? user.role}</Text>
              </View>
            ) : null}
            {user.organization ? (
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, { color: colors.icon }]}>Organization</Text>
                <Text style={[styles.value, { color: colors.ink }]}>{user.organization}</Text>
              </View>
            ) : null}
            {user.intendedUsage ? (
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, { color: colors.icon }]}>Intended Usage</Text>
                <Text style={[styles.value, { color: colors.ink }]}>{user.intendedUsage}</Text>
              </View>
            ) : null}
            {user.termsAcceptedAt ? (
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, { color: colors.icon }]}>Onboarding Completed</Text>
                <Text style={[styles.value, { color: colors.ink }]}>
                  {(() => {
                    try {
                      const d = new Date(user.termsAcceptedAt);
                      return isNaN(d.getTime()) ? 'Completed' : d.toLocaleDateString();
                    } catch {
                      return 'Completed';
                    }
                  })()}
                </Text>
              </View>
            ) : null}
          </>
        ) : (
          <Text style={{ color: colors.icon }}>Loading…</Text>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.sectionLabel, { color: colors.icon }]}>Preferences</Text>
        {settingsError ? <Banner tone="error">{settingsError}</Banner> : null}
        {!settings ? (
          <Text style={{ color: colors.icon }}>Loading…</Text>
        ) : (
          <>
            <PreferenceRow label="Dark theme" color={colors.ink}>
              <Switch value={settings.theme === 'dark'} onValueChange={(value) => void saveSettings({ theme: value ? 'dark' : 'light' })} />
            </PreferenceRow>
            <PreferenceRow label="Notifications" color={colors.ink}>
              <Switch value={Boolean(settings.notifications)} onValueChange={(value) => void saveSettings({ notifications: value })} />
            </PreferenceRow>
            <PreferenceRow label="Chat history" color={colors.ink}>
              <Switch value={Boolean(settings.chatHistoryEnabled)} onValueChange={(value) => void saveSettings({ chatHistoryEnabled: value })} />
            </PreferenceRow>
            <PreferenceRow label={`Language: ${settings.language ?? 'en'}`} color={colors.ink}>
              <PreferenceButton label="Change" onPress={() => void saveSettings({ language: nextLanguage(settings.language) })} colors={colors} />
            </PreferenceRow>
            <PreferenceRow label={`Export format: ${(settings.exportFormat ?? 'json').toUpperCase()}`} color={colors.ink}>
              <PreferenceButton label="Change" onPress={() => void saveSettings({ exportFormat: nextExportFormat(settings.exportFormat) })} colors={colors} />
            </PreferenceRow>
            <PreferenceRow label={`Model temperature: ${(typeof settings.modelTemperature === 'number' ? settings.modelTemperature : 0.7).toFixed(1)}`} color={colors.ink}>
              <PreferenceButton label="Adjust" onPress={() => void saveSettings({ modelTemperature: settings.modelTemperature >= 1 ? 0 : Math.min(1, (settings.modelTemperature ?? 0.7) + 0.1) })} colors={colors} />
            </PreferenceRow>
          </>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.sectionLabel, { color: colors.icon }]}>Plan</Text>
        {subscriptionQuery.isPending ? (
          <Text style={{ color: colors.icon }}>Loading…</Text>
        ) : subscriptionQuery.isError ? (
          <Banner tone="error">{describeError(subscriptionQuery.error)}</Banner>
        ) : (
          <>
            <Text style={[styles.value, { color: colors.ink }]}>{subscription?.planType ?? 'Free'}</Text>
            {subscription?.status === 'past_due' ? (
              <Text style={{ color: colors.signal }}>Payment past due — access continues until it&apos;s resolved.</Text>
            ) : null}
            {subscription?.planType && subscription.planType !== 'Free' && subscription.cancelAtPeriodEnd && (subscription.renewalDate ?? subscription.expiryDate ?? subscription.expiresAt) ? (
              <Text style={{ color: colors.icon }}>
                Cancels on {new Date(subscription.renewalDate ?? subscription.expiryDate ?? subscription.expiresAt!).toLocaleDateString()}.
              </Text>
            ) : null}
          </>
        )}
        <Button
          label="Manage subscription in Google Play"
          variant="outline"
          onPress={async () => {
            const productId = googlePlayProductIdForPlan(subscription?.planType ?? 'Integrated');
            if (!productId) return;
            const { deepLinkToSubscriptions } = await import('expo-iap');
            await deepLinkToSubscriptions({ skuAndroid: productId, packageNameAndroid: 'com.askadza.app' });
          }}
          style={styles.manageButton}
        />
        {subscription && subscription.planType && subscription.planType !== 'Free' && !subscription.cancelAtPeriodEnd ? (
          <Button label="Cancel subscription" variant="outline" onPress={() => void handleCancelSubscription()} loading={cancelling} style={styles.manageButton} />
        ) : null}
        {subscriptionQuery.data?.subscription ? (
          <Button label="Change plan" variant="outline" onPress={() => router.push('/(onboarding)/select-plan')} style={styles.manageButton} />
        ) : null}
      </Card>

      <Button label="Privacy Policy" variant="outline" onPress={() => router.push('/privacy')} style={styles.action} />
      <Button label="Sign out" variant="secondary" onPress={() => logout()} style={styles.action} />
      <Button label="Delete account" variant="danger" onPress={() => router.push('/delete-account')} style={styles.action} />
    </Screen>
  );
}

function PreferenceRow({ label, color, children }: { label: string; color?: string; children: React.ReactNode }) {
  return (
    <View style={styles.preferenceRow}>
      <Text style={[styles.preferenceLabel, color ? { color } : null]}>{label}</Text>
      {children}
    </View>
  );
}

function PreferenceButton({ label, onPress, colors }: { label: string; onPress: () => void; colors: (typeof Colors)['light'] }) {
  return (
    <Pressable onPress={onPress} style={[styles.preferenceButton, { borderColor: colors.border }]} accessibilityRole="button">
      <Text style={{ color: colors.field, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function nextLanguage(language: 'en' | 'es' | 'fr' | 'de' | 'pt' | 'zh') {
  const languages = ['en', 'es', 'fr', 'de', 'pt', 'zh'] as const;
  return languages[(languages.indexOf(language) + 1) % languages.length];
}

function nextExportFormat(format: 'json' | 'pdf' | 'csv') {
  const formats = ['json', 'pdf', 'csv'] as const;
  return formats[(formats.indexOf(format) + 1) % formats.length];
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: Spacing.lg,
  },
  card: {
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  field: {
    marginBottom: Spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  value: {
    fontSize: 17,
  },
  manageButton: {
    marginTop: Spacing.md,
  },
  action: {
    marginBottom: Spacing.md,
  },
  preferenceRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  preferenceLabel: {
    color: Colors.light.ink,
    flex: 1,
    fontSize: 15,
  },
  preferenceButton: {
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
});



