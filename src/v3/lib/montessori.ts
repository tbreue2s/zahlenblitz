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

export interface KernaufgabenDecomposition {
  op: '+' | '-';
  firstFactor: number;
  secondFactor: number;
  firstProduct: number;
  secondProduct: number;
  totalProduct: number;
}

const CORE_FACTORS = new Set([1, 2, 5, 10]);

export function isKernaufgabeFactor(n: number): boolean {
  return CORE_FACTORS.has(n);
}

export function isKernaufgabePair(a: number, b: number): boolean {
  return CORE_FACTORS.has(a) || CORE_FACTORS.has(b);
}

export interface DeriveInput {
  f1: number;
  b1: number;
  p1: number;
  f2: number;
  b2: number;
  p2: number;
  r1: number;
  op: '+' | '-';
  r2: number;
  erg: number;
}

export interface DeriveEvaluationResult {
  isValid: boolean;
  row1Correct: boolean;
  row2Correct: boolean;
  row3UsesRowResults: boolean;
  row3ArithmeticCorrect: boolean;
  targetCorrect: boolean;
  row1IsKernaufgabe: boolean;
  row2IsKernaufgabe: boolean;
  usedKernaufgaben: boolean;
  errorMessage: string | null;
}

/**
 * Prüft eine freie 3-zeilige Herleitung für die Aufgabe targetA · targetB = targetC.
 * Erlaubt jeden mathematisch korrekten Weg (Addition oder Subtraktion zweier Teilprodukte)
 * und erkennt zusätzlich, ob beide Hilfsaufgaben Kernaufgaben (1, 2, 5, 10) nutzen.
 */
export function evaluateKernaufgabenDerivation(
  targetA: number,
  targetB: number,
  input: DeriveInput
): DeriveEvaluationResult {
  const targetC = targetA * targetB;
  const { f1, b1, p1, f2, b2, p2, r1, op, r2, erg } = input;

  const row1FactorsPositive = f1 >= 1 && b1 >= 1;
  const row2FactorsPositive = f2 >= 1 && b2 >= 1;
  const row1Correct = row1FactorsPositive && f1 * b1 === p1;
  const row2Correct = row2FactorsPositive && f2 * b2 === p2;

  const row3UsesRowResults =
    (r1 === p1 && r2 === p2) || (r1 === p2 && r2 === p1);
  const row3Expected = op === '+' ? r1 + r2 : r1 - r2;
  const row3ArithmeticCorrect = row3Expected === erg;
  const targetCorrect = erg === targetC;

  const row1IsKernaufgabe = isKernaufgabePair(f1, b1);
  const row2IsKernaufgabe = isKernaufgabePair(f2, b2);
  const usedKernaufgaben = row1IsKernaufgabe && row2IsKernaufgabe;

  const isValid =
    row1Correct &&
    row2Correct &&
    row3UsesRowResults &&
    row3ArithmeticCorrect &&
    targetCorrect;

  let errorMessage: string | null = null;
  if (!row1FactorsPositive) {
    errorMessage = 'Zeile 1: Bitte Faktoren ab 1 eingeben (keine 0).';
  } else if (!row1Correct) {
    errorMessage = `Zeile 1 stimmt noch nicht: Was ist ${f1} · ${b1}?`;
  } else if (!row2FactorsPositive) {
    errorMessage = 'Zeile 2: Bitte Faktoren ab 1 eingeben (keine 0).';
  } else if (!row2Correct) {
    errorMessage = `Zeile 2 stimmt noch nicht: Was ist ${f2} · ${b2}?`;
  } else if (!row3UsesRowResults) {
    errorMessage = `Zeile 3 soll deine beiden Ergebnisse (${p1} und ${p2}) zusammenrechnen.`;
  } else if (!row3ArithmeticCorrect) {
    errorMessage = `Zeile 3 stimmt noch nicht: Rechne ${r1} ${op === '+' ? '+' : '−'} ${r2} genau aus.`;
  } else if (!targetCorrect) {
    errorMessage = `Das Endergebnis (${erg}) passt noch nicht zu ${targetA} · ${targetB}.`;
  }

  return {
    isValid,
    row1Correct,
    row2Correct,
    row3UsesRowResults,
    row3ArithmeticCorrect,
    targetCorrect,
    row1IsKernaufgabe,
    row2IsKernaufgabe,
    usedKernaufgaben,
    errorMessage,
  };
}

/**
 * Zerlegt eine 1×1-Aufgabe a · b anhand der Kernaufgaben (1, 2, 5, 10)
 * durch Addition (3=2+1, 6=5+1, 7=5+2) oder Subtraktion (4=5-1, 8=10-2, 9=10-1).
 * Gibt null zurück, wenn a selbst bereits eine Kernaufgabe ist.
 */
export function getKernaufgabenDecomposition(
  a: number,
  b: number
): KernaufgabenDecomposition | null {
  if (CORE_FACTORS.has(a)) return null;

  let op: '+' | '-';
  let firstFactor: number;
  let secondFactor: number;

  switch (a) {
    case 3:
      op = '+';
      firstFactor = 2;
      secondFactor = 1;
      break;
    case 4:
      op = '-';
      firstFactor = 5;
      secondFactor = 1;
      break;
    case 6:
      op = '+';
      firstFactor = 5;
      secondFactor = 1;
      break;
    case 7:
      op = '+';
      firstFactor = 5;
      secondFactor = 2;
      break;
    case 8:
      op = '-';
      firstFactor = 10;
      secondFactor = 2;
      break;
    case 9:
      op = '-';
      firstFactor = 10;
      secondFactor = 1;
      break;
    default:
      return null;
  }

  return {
    op,
    firstFactor,
    secondFactor,
    firstProduct: firstFactor * b,
    secondProduct: secondFactor * b,
    totalProduct: a * b,
  };
}
