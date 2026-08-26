import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

/** True/false once NetInfo reports; null until the first event arrives. */
export function useOnlineStatus(): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false);
    });
  }, []);

  return online;
}
