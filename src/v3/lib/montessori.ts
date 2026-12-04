export interface MontessoriColor {
  name: string;
  bg: string;
  border: string;
  text: string;
}

/**
 * Klassische Montessori-Perlenfarben für die Zahlen 1 bis 10:
 * 1: Rot, 2: Grün, 3: Rosa, 4: Gelb, 5: Hellblau,
 * 6: Lila, 7: Weiß, 8: Braun, 9: Dunkelblau, 10: Gold
 */
export const MONTESSORI_COLORS: Record<number, MontessoriColor> = {
  1: { name: 'Rot', bg: '#DC2626', border: '#991B1B', text: '#FFFFFF' },
  2: { name: 'Grün', bg: '#16A34A', border: '#166534', text: '#FFFFFF' },
  3: { name: 'Rosa', bg: '#F472B6', border: '#DB2777', text: '#FFFFFF' },
  4: { name: 'Gelb', bg: '#FACC15', border: '#CA8A04', text: '#422006' },
  5: { name: 'Hellblau', bg: '#38BDF8', border: '#0284C7', text: '#082F49' },
  6: { name: 'Lila', bg: '#9333EA', border: '#6B21A8', text: '#FFFFFF' },
  7: { name: 'Weiß', bg: '#FFFFFF', border: '#94A3B8', text: '#0F172A' },
  8: { name: 'Braun', bg: '#92400E', border: '#78350F', text: '#FFFFFF' },
  9: { name: 'Dunkelblau', bg: '#1D4ED8', border: '#1E3A8A', text: '#FFFFFF' },
  10: { name: 'Gold', bg: '#F59E0B', border: '#B45309', text: '#451A03' },
};

export function getMontessoriColor(n: number): MontessoriColor {
  const clamped = Math.max(1, Math.min(10, Math.round(n)));
  return MONTESSORI_COLORS[clamped];
}
