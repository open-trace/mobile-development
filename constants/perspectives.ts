import type { Perspective } from '@/lib/types/api';

export interface PerspectiveCardContent {
  perspective: Perspective;
  title: string;
  description: string;
}

export const PERSPECTIVE_CARDS: PerspectiveCardContent[] = [
  {
    perspective: 'Government',
    title: 'Government & Public Institutions',
    description:
      'Quickly understand production trends, regional risks, and food security pressures to support planning, policy design, and resource allocation, without waiting months for reports.',
  },
  {
    perspective: 'NGOs',
    title: 'Development Partners & Foundations',
    description:
      'Identify priority regions, overlapping climate–nutrition–market risks, and monitor program relevance using consistent, localized intelligence rather than fragmented project data.',
  },
  {
    perspective: 'Agribusinesses',
    title: 'Private Sector Actors',
    description:
      'Assess production stability, market volatility, and regional risk exposure to guide sourcing strategies, investment decisions, and agricultural finance.',
  },
  {
    perspective: 'Farmers',
    title: 'Farmers, Cooperatives & Communities',
    description:
      'Access clearer insights on changing conditions, such as rainfall patterns, market movements, and production trends, through trusted intermediaries and programs, rather than fragmented or delayed information.',
  },
];
