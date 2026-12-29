export interface GateChallenge {
  question: string;
  parts: string[];
  solution: number;
}

const ONES_PREFIX = [
  '',
  'ein',
  'zwei',
  'drei',
  'vier',
  'fünf',
  'sechs',
  'sieben',
  'acht',
  'neun',
] as const;

const TEENS = [
  'zehn',
  'elf',
  'zwölf',
  'dreizehn',
  'vierzehn',
  'fünfzehn',
  'sechzehn',
  'siebzehn',
  'achtzehn',
  'neunzehn',
] as const;

const TENS = [
  '',
  '',
  'zwanzig',
  'dreißig',
  'vierzig',
  'fünfzig',
  'sechzig',
  'siebzig',
  'achtzig',
  'neunzig',
] as const;

function twoDigitsToGerman(n: number): string {
  if (n <= 0 || n >= 100) return '';
  if (n === 1) return 'eins';
  if (n < 10) return ONES_PREFIX[n];
  if (n < 20) return TEENS[n - 10];

  const ones = n % 10;
  const tens = Math.floor(n / 10);
  if (ones === 0) return TENS[tens];
  return `${ONES_PREFIX[ones]}und${TENS[tens]}`;
}

/**
 * Zerlegt eine vierstellige Zahl (1000–9999) in ausgeschriebene deutsche Wortbestandteile,
 * sodass zwischen Tausender-, Hunderter- und Zehner/Einer-Teil sauber umgebrochen werden kann.
 */
export function numberToGermanParts(n: number): string[] {
  if (!Number.isInteger(n) || n < 1000 || n > 9999) {
    throw new RangeError(`Erwartet eine ganze Zahl zwischen 1000 und 9999, erhalten: ${n}`);
  }

  const thousands = Math.floor(n / 1000);
  const hundreds = Math.floor((n % 1000) / 100);
  const rest = n % 100;

  const parts: string[] = [`${ONES_PREFIX[thousands]}tausend`];
  if (hundreds > 0) {
    parts.push(`${ONES_PREFIX[hundreds]}hundert`);
  }
  if (rest > 0) {
    parts.push(twoDigitsToGerman(rest));
  }
  return parts;
}

export function numberToGermanWord(n: number): string {
  return numberToGermanParts(n).join('');
}

/**
 * Erzeugt eine zufällige vierstellige Zahl ohne Nullstellen und mit zweistelligem Rest (21–99, kein Zehner),
 * sodass Erwachsene sie mühelos abtippen können, Grundschulkinder sie aber nicht leicht lösen.
 */
export function generateParentalGateChallenge(): GateChallenge {
  const thousands = 1 + Math.floor(Math.random() * 9);
  const hundreds = 1 + Math.floor(Math.random() * 9);
  const tens = 2 + Math.floor(Math.random() * 8); // 2..9
  const ones = 1 + Math.floor(Math.random() * 9); // 1..9
  const solution = thousands * 1000 + hundreds * 100 + tens * 10 + ones;

  return {
    question: 'Nur für Erwachsene: Tippe diese Zahl als Ziffern ein:',
    parts: numberToGermanParts(solution),
    solution,
  };
}
