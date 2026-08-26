import type { Perspective } from '@/lib/types/api';

/** Static example prompts shown after picking a perspective — not backend content. */
export const PERSPECTIVE_QUESTIONS: Record<Perspective, string[]> = {
  Government: [
    'What is the current state of cassava in Nigeria?',
    'Which regions in Kenya have seen declining maize yields over the past three seasons?',
    'Have maize yields in Kenya declined in recent seasons?',
    'How have staple crop prices evolved this season, and where are price pressures emerging?',
  ],
  NGOs: [
    'Which regions in the Sahel show overlapping drought and nutrition risks this season?',
    'How has food insecurity trended across our program areas in East Africa?',
    'Have cassava yields declined in program areas across West Africa recently?',
    'Where are market price pressures emerging that could affect funding priorities?',
  ],
  Agribusinesses: [
    'What is the current state of cocoa production in Ghana?',
    'Which regions in West Africa show rising sourcing risk for cassava this season?',
    'Have coffee yields declined in Ethiopia over the past few seasons?',
    'How have commodity prices evolved this season, and where is volatility emerging?',
  ],
  Farmers: [
    'What is the rainfall outlook for my region this season?',
    'Which nearby regions have seen declining maize yields recently?',
    'Have market prices for staple crops changed this season?',
    'What should I expect for the upcoming planting season?',
  ],
};
