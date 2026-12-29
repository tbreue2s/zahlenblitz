import assert from 'node:assert';
import {
  generateParentalGateChallenge,
  numberToGermanParts,
  numberToGermanWord,
} from '../src/v3/lib/parentalGate';

console.log('=== START PARENTAL GATE TESTS ===');

assert.strictEqual(numberToGermanWord(1000), 'eintausend');
assert.strictEqual(numberToGermanWord(1001), 'eintausendeins');
assert.strictEqual(numberToGermanWord(1016), 'eintausendsechzehn');
assert.strictEqual(numberToGermanWord(1017), 'eintausendsiebzehn');
assert.strictEqual(numberToGermanWord(1100), 'eintausendeinhundert');
assert.strictEqual(numberToGermanWord(1101), 'eintausendeinhunderteins');
assert.strictEqual(numberToGermanWord(2021), 'zweitausendeinundzwanzig');
assert.strictEqual(numberToGermanWord(3430), 'dreitausendvierhundertdreißig');
assert.strictEqual(numberToGermanWord(6766), 'sechstausendsiebenhundertsechsundsechzig');
assert.strictEqual(numberToGermanWord(7877), 'siebentausendachthundertsiebenundsiebzig');
assert.strictEqual(numberToGermanWord(9999), 'neuntausendneunhundertneunundneunzig');

assert.deepStrictEqual(numberToGermanParts(4283), [
  'viertausend',
  'zweihundert',
  'dreiundachtzig',
]);

assert.throws(() => numberToGermanParts(999), RangeError);
assert.throws(() => numberToGermanParts(10000), RangeError);

const seen = new Set<number>();
for (let i = 0; i < 200; i++) {
  const ch = generateParentalGateChallenge();
  assert.ok(ch.solution >= 1000 && ch.solution <= 9999, `Lösung muss 4-stellig sein: ${ch.solution}`);
  assert.strictEqual(ch.parts.length, 3, 'Challenge muss Tausender, Hunderter und Rest enthalten');
  assert.strictEqual(ch.parts.join(''), numberToGermanWord(ch.solution));
  seen.add(ch.solution);
}
assert.ok(seen.size > 50, 'Zufallsgenerator muss unterschiedliche Zahlen liefern');

console.log('✓ Alle Parental-Gate-Tests bestanden!');
