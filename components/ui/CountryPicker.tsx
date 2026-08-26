import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField } from '@/components/ui/TextField';
import { COUNTRIES } from '@/constants/countries';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface CountryPickerProps {
  value: string | null;
  onChange: (country: string) => void;
  error?: string;
  disabled?: boolean;
}

export function CountryPicker({ value, onChange, error, disabled }: CountryPickerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [query]);

  return (
    <View>
      <Text style={[styles.label, { color: colors.ink }]}>Country</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `Country: ${value}` : 'Select your country'}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          { borderColor: error ? colors.signal : colors.border, backgroundColor: colors.paperMuted, opacity: disabled ? 0.6 : 1 },
        ]}
      >
        <Text style={{ color: value ? colors.ink : colors.icon, fontSize: 17 }}>
          {value ?? 'Select your country'}
        </Text>
      </Pressable>
      {error ? (
        <Text style={[styles.error, { color: colors.signal }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={[styles.modal, { backgroundColor: colors.paper }]}>
          <TextField
            label="Search countries"
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
          />
          <FlatList
            data={results}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                  setQuery('');
                }}
                style={styles.row}
              >
                <Text style={{ color: colors.ink, fontSize: 17 }}>{item}</Text>
              </Pressable>
            )}
            ListEmptyComponent={
              <Text style={{ color: colors.icon, padding: Spacing.lg }}>No countries match &quot;{query}&quot;.</Text>
            }
          />
          <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.closeButton}>
            <Text style={{ color: colors.field, fontSize: 17, fontWeight: '700' }}>Close</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  trigger: {
    minHeight: 52,
    borderWidth: 1.5,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  modal: {
    flex: 1,
    padding: Spacing.lg,
    paddingTop: Spacing.xxl,
    gap: Spacing.md,
  },
  row: {
    paddingVertical: Spacing.md,
  },
  closeButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
