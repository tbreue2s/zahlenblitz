import assert from 'node:assert';
import { createNewProfileV3 } from '../src/v3/lib/storage';

console.log('=== START KEYPAD LAYOUT TESTS ===');

// 1. Standard-Vorbelegung: Zahlen-Held -> Zahlenstrahl ('row'), 1x1 Meister -> Nummernblock ('pin')
const pmProfile = createNewProfileV3('Leo', '🦊', 'plusminus');
assert.strictEqual(pmProfile.keypadLayout, 'row');

const multProfile = createNewProfileV3('Maya', '🦉', 'mult');
assert.strictEqual(multProfile.keypadLayout, 'pin');

// 2. Explizite Auswahl beim Anlegen überschreibt Standard-Vorbelegung
const customPm = createNewProfileV3('Tim', '🐻', 'plusminus', { keypadLayout: 'pin' });
assert.strictEqual(customPm.keypadLayout, 'pin');

const customMult = createNewProfileV3('Mia', '🐱', 'mult', { keypadLayout: 'row' });
assert.strictEqual(customMult.keypadLayout, 'row');

console.log('✓ Alle Keypad-Layout-Tests bestanden!');
