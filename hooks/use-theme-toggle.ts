import { useColorScheme } from '@/hooks/use-color-scheme';
import { setColorSchemeOverride } from '@/lib/theme/colorSchemeStore';

export function useThemeToggle() {
  const scheme = useColorScheme();
  return {
    scheme,
    toggle: () => setColorSchemeOverride(scheme === 'dark' ? 'light' : 'dark'),
  };
}
