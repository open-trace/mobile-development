import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import { getColorSchemeOverride, subscribeColorSchemeOverride } from '@/lib/theme/colorSchemeStore';

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 * Also layers in the manual light/dark override (see useThemeToggle).
 */
export function useColorScheme(): 'light' | 'dark' {
  const [hasHydrated, setHasHydrated] = useState(false);
  const [override, setOverride] = useState(getColorSchemeOverride());

  useEffect(() => {
    setHasHydrated(true);
    return subscribeColorSchemeOverride(setOverride);
  }, []);

  const system = useRNColorScheme();

  if (!hasHydrated) return 'light';
  return override ?? system ?? 'light';
}
