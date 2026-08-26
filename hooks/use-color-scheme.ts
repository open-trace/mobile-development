import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import { getColorSchemeOverride, subscribeColorSchemeOverride } from '@/lib/theme/colorSchemeStore';

/** System preference, unless the user has explicitly toggled light/dark (see useThemeToggle). */
export function useColorScheme(): 'light' | 'dark' {
  const system = useRNColorScheme();
  const [override, setOverride] = useState(getColorSchemeOverride());

  useEffect(() => subscribeColorSchemeOverride(setOverride), []);

  return override ?? system ?? 'light';
}
