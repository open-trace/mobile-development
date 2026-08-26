import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

const logoSource = require('@/assets/images/logo.png');

interface LogoProps {
  size?: number;
}

export function Logo({ size = 72 }: LogoProps) {
  return (
    <Image
      source={logoSource}
      accessibilityLabel="Askadza logo"
      style={[styles.image, { width: size, height: size }]}
      contentFit="contain"
    />
  );
}

const styles = StyleSheet.create({
  image: {
    alignSelf: 'center',
  },
});
