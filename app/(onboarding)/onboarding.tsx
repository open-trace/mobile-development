import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { RolePicker } from '@/components/ui/RolePicker';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errorMessages';
import { completeOnboarding, getMe } from '@/lib/api/users';
import { useSession } from '@/lib/auth/SessionContext';

export default function OnboardingScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { user, updateUser } = useSession();

  const [role, setRole] = useState(user?.profession ?? user?.role ?? '');
  const [organization, setOrganization] = useState(user?.organization ?? '');
  const [intendedUsage, setIntendedUsage] = useState(user?.intendedUsage ?? '');

  const [privacyPolicy, setPrivacyPolicy] = useState(user?.acknowledgements?.privacyPolicy ?? false);
  const [termsOfUse, setTermsOfUse] = useState(user?.acknowledgements?.termsOfUse ?? false);
  const [knowledgeCentre, setKnowledgeCentre] = useState(user?.acknowledgements?.knowledgeCentre ?? false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingBoxes, setMissingBoxes] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<{ role?: string; organization?: string; intendedUsage?: string }>({});

  const validate = () => {
    const errs: { role?: string; organization?: string; intendedUsage?: string } = {};
    const missing: string[] = [];

    if (!role.trim()) {
      errs.role = 'Please select a role / profession.';
    }

    if (organization && organization.length > 191) {
      errs.organization = 'Organization must be 191 characters or fewer.';
    }

    if (!intendedUsage.trim()) {
      errs.intendedUsage = 'Please describe your intended usage.';
    } else if (intendedUsage.trim().length < 10) {
      errs.intendedUsage = 'Please describe your intended usage in at least 10 characters.';
    } else if (intendedUsage.length > 2000) {
      errs.intendedUsage = 'Intended usage must be 2000 characters or fewer.';
    }

    if (!privacyPolicy) missing.push('privacyPolicy');
    if (!termsOfUse) missing.push('termsOfUse');
    if (!knowledgeCentre) missing.push('knowledgeCentre');

    setFieldErrors(errs);
    setMissingBoxes(missing);

    if (Object.keys(errs).length > 0 || missing.length > 0) {
      if (missing.length > 0) {
        setError('Please accept all required acknowledgements to proceed.');
      } else {
        setError('Please fix the highlighted errors.');
      }
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    setError(null);
    setMissingBoxes([]);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await completeOnboarding({
        role: role.trim(),
        organization: organization.trim() || null,
        intendedUsage: intendedUsage.trim(),
        acknowledgements: {
          privacyPolicy,
          termsOfUse,
          knowledgeCentre,
        },
      });

      // Saving the user with termsAcceptedAt set is what moves AuthGate on to chat: it
      // redirects by itself. Navigating here as well raced that redirect and fired a REPLACE
      // after the navigator had been swapped out. If the response has no user, fetch it.
      const user = response.user ?? (await getMe()).user;
      if (user) await updateUser(user);
    } catch (err) {
      if (err instanceof ApiError && err.missing) {
        setMissingBoxes(err.missing);
      }
      setError(describeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>
        Complete your onboarding
      </Text>
      <Text style={[styles.subtitle, { color: colors.icon }]}>
        Please provide a few details about your work and review our terms before entering the platform.
      </Text>

      {error ? (
        <View style={styles.banner}>
          <Banner tone="error">{error}</Banner>
        </View>
      ) : null}

      <Card style={styles.card}>
        <Text style={[styles.sectionHeading, { color: colors.icon }]}>Account details</Text>
        <View style={styles.readonlyField}>
          <Text style={[styles.readonlyLabel, { color: colors.icon }]}>Name</Text>
          <Text style={[styles.readonlyValue, { color: colors.ink }]}>{user?.name ?? '—'}</Text>
        </View>
        <View style={styles.readonlyField}>
          <Text style={[styles.readonlyLabel, { color: colors.icon }]}>Email</Text>
          <Text style={[styles.readonlyValue, { color: colors.ink }]}>{user?.email ?? '—'}</Text>
        </View>
        <View style={styles.readonlyField}>
          <Text style={[styles.readonlyLabel, { color: colors.icon }]}>Country</Text>
          <Text style={[styles.readonlyValue, { color: colors.ink }]}>{user?.country ?? '—'}</Text>
        </View>
      </Card>

      <View style={styles.formSection}>
        <RolePicker
          value={role || null}
          onChange={(newRole) => {
            setRole(newRole);
            setFieldErrors((prev) => ({ ...prev, role: undefined }));
          }}
          error={fieldErrors.role}
        />

        <TextField
          label="Organization (optional)"
          value={organization}
          onChangeText={(text) => {
            setOrganization(text);
            setFieldErrors((prev) => ({ ...prev, organization: undefined }));
          }}
          placeholder="e.g. Green Valley Cooperative"
          maxLength={191}
          error={fieldErrors.organization}
          hint="Up to 191 characters"
        />

        <TextField
          label="Intended usage *"
          value={intendedUsage}
          onChangeText={(text) => {
            setIntendedUsage(text);
            setFieldErrors((prev) => ({ ...prev, intendedUsage: undefined }));
          }}
          placeholder="e.g. Tracking regional maize prices and supply trends for our members"
          multiline
          numberOfLines={4}
          style={styles.textArea}
          maxLength={2000}
          error={fieldErrors.intendedUsage}
          hint={`10 to 2000 characters (${intendedUsage.length}/2000)`}
        />
      </View>

      <Card style={styles.card}>
        <Text style={[styles.sectionHeading, { color: colors.icon }]}>Required acknowledgements</Text>

        <CheckboxRow
          checked={privacyPolicy}
          onToggle={() => {
            setPrivacyPolicy((prev) => !prev);
            setMissingBoxes((prev) => prev.filter((b) => b !== 'privacyPolicy'));
          }}
          label="I've read and agree to the Privacy Policy."
          isMissing={missingBoxes.includes('privacyPolicy')}
          colors={colors}
          actionLabel="View policy"
          onAction={() => router.push('/privacy')}
        />

        <CheckboxRow
          checked={termsOfUse}
          onToggle={() => {
            setTermsOfUse((prev) => !prev);
            setMissingBoxes((prev) => prev.filter((b) => b !== 'termsOfUse'));
          }}
          label="I've read and agree to the Terms of Use."
          isMissing={missingBoxes.includes('termsOfUse')}
          colors={colors}
        />

        <CheckboxRow
          checked={knowledgeCentre}
          onToggle={() => {
            setKnowledgeCentre((prev) => !prev);
            setMissingBoxes((prev) => prev.filter((b) => b !== 'knowledgeCentre'));
          }}
          label="I've reviewed the Knowledge Centre and understand Ask ADZA outputs include confidence indicators and are not professional advice."
          isMissing={missingBoxes.includes('knowledgeCentre')}
          colors={colors}
        />
      </Card>

      <Button
        label="Complete onboarding"
        onPress={handleSubmit}
        loading={submitting}
        style={styles.submitButton}
      />
    </Screen>
  );
}

interface CheckboxRowProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  isMissing?: boolean;
  colors: (typeof Colors)['light'];
  actionLabel?: string;
  onAction?: () => void;
}

function CheckboxRow({
  checked,
  onToggle,
  label,
  isMissing,
  colors,
  actionLabel,
  onAction,
}: CheckboxRowProps) {
  return (
    <View
      style={[
        styles.checkboxRowContainer,
        isMissing ? { borderColor: colors.signal, backgroundColor: colors.paperMuted } : null,
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        onPress={onToggle}
        style={styles.checkboxRow}
      >
        <View
          style={[
            styles.checkboxBox,
            { borderColor: isMissing ? colors.signal : checked ? colors.field : colors.border },
            checked ? { backgroundColor: colors.field } : { backgroundColor: colors.paperMuted },
          ]}
        >
          {checked ? <IconSymbol name="checkmark" size={14} color="#fff" /> : null}
        </View>
        <Text style={[styles.checkboxLabel, { color: colors.ink }]}>{label}</Text>
      </Pressable>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} style={styles.actionLink}>
          <Text style={[styles.actionLinkText, { color: colors.field }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 21,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  banner: {
    marginBottom: Spacing.lg,
  },
  card: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  readonlyField: {
    marginBottom: Spacing.xs,
  },
  readonlyLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  readonlyValue: {
    fontSize: 16,
    marginTop: 2,
  },
  formSection: {
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: Spacing.sm,
  },
  checkboxRowContainer: {
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: Radii.sm,
    padding: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  actionLink: {
    alignSelf: 'flex-start',
    marginLeft: 30,
    marginTop: 2,
  },
  actionLinkText: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  submitButton: {
    marginTop: Spacing.md,
    marginBottom: Spacing.xxl,
  },
});
