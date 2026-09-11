import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="select-country" />
      <Stack.Screen name="select-plan" />
      <Stack.Screen name="onboarding" />
    </Stack>
  );
}
