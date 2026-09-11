import type { OnboardingRole } from '@/lib/types/api';

export const ONBOARDING_ROLES: readonly OnboardingRole[] = [
  'Farmer',
  'Cooperative Leader',
  'Extension Agent',
  'Policy Analyst',
  'Government Official',
  'NGO / Development Practitioner',
  'Researcher / Academic',
  'Agribusiness Professional',
  'Financial / Investment Analyst',
  'Consultant',
  'Student',
  'Journalist / Media Professional',
  'Technology / Data Professional',
  'Other',
] as const;
