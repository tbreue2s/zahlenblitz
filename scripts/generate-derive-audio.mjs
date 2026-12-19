import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function loadEnv() {
  const candidatePaths = [
    path.resolve(REPO_ROOT, '.env'),
    path.resolve(REPO_ROOT, '..', 'lesecoach-v3', '.env'),
    path.resolve(REPO_ROOT, '..', 'lesecoach-v2', '.env'),
  ];

  for (const envPath of candidatePaths) {
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadEnv();

const GEMINI_TTS_MODELS = [
  process.env.GEMINI_TTS_MODEL || 'gemini-3.1-flash-tts-preview',
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

const VOICE_GEMINI = 'Kore';
const VOICE_CHIRP = 'de-DE-Chirp3-HD-Fenrir';

const DERIVE_CLIPS = [
  {
    id: 'intro',
    outPath: path.resolve(REPO_ROOT, 'public/audio/derive-help-intro.mp3'),
    text: 'Schwere Malaufgaben zerlegst du in zwei leichte Kernaufgaben mit 1, 2, 5 oder 10. Im folgenden Beispiel mit 7 mal 8 also zum Beispiel 5 mal 8 plus 2 mal 8. Diese Teilaufgaben kannst du einzeln ausrechnen und dann die Ergebnisse in der dritten Zeile zusammenrechnen.',
    prompt:
      'Sprich mit einer warmherzigen, ruhigen und kinderfreundlichen Erzählerstimme auf Deutsch:\nSchwere Malaufgaben zerlegst du in zwei leichte Kernaufgaben mit 1, 2, 5 oder 10. Im folgenden Beispiel mit 7 mal 8 also zum Beispiel 5 mal 8 plus 2 mal 8. Diese Teilaufgaben kannst du einzeln ausrechnen und dann die Ergebnisse in der dritten Zeile zusammenrechnen.',
  },
  {
    id: 'step1',
    outPath: path.resolve(REPO_ROOT, 'public/audio/derive-help-step1.mp3'),
    text: '5 mal 8 sind 40.',
    prompt:
      'Sprich freundlich, klar und kinderfreundlich auf Deutsch:\n5 mal 8 sind 40.',
  },
  {
    id: 'step2',
    outPath: path.resolve(REPO_ROOT, 'public/audio/derive-help-step2.mp3'),
    text: '2 mal 8 sind 16.',
    prompt:
      'Sprich freundlich, klar und kinderfreundlich auf Deutsch:\n2 mal 8 sind 16.',
  },
  {
    id: 'step3',
    outPath: path.resolve(REPO_ROOT, 'public/audio/derive-help-step3.mp3'),
    text: '40 plus 16 sind 56.',
    prompt:
      'Sprich freundlich, begeistert und kinderfreundlich auf Deutsch:\n40 plus 16 sind 56.',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getAudioDurationSec(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' }
    ).trim();
    return parseFloat(out) || 0;
  } catch {
    return 0;
  }
}

function encodeToMp3(rawBuf, mimeType, outMp3Path) {
  fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
  const tmpFile = `${outMp3Path}.tmp`;
  fs.writeFileSync(tmpFile, rawBuf);

  try {
    if (mimeType.includes('l16') || mimeType.includes('pcm')) {
      execFileSync(
        'ffmpeg',
        ['-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', tmpFile, '-b:a', '192k', outMp3Path],
        { stdio: 'pipe' }
      );
    } else {
      execFileSync('ffmpeg', ['-y', '-i', tmpFile, '-b:a', '192k', outMp3Path], { stdio: 'pipe' });
    }
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {}
  }
}

async function synthesizeToMp3(clip) {
  const apiKey = process.env.GEMINI_API_KEY;
  const gcpKey = process.env.GOOGLE_CLOUD_TTS_KEY || process.env.GCP_TTS_API_KEY;

  if (!apiKey && gcpKey) {
    const resp = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${gcpKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text: clip.text },
        voice: { languageCode: 'de-DE', name: VOICE_CHIRP },
        audioConfig: { audioEncoding: 'MP3', speakingRate: 0.96 },
      }),
    });
    if (!resp.ok) {
      throw new Error(`Chirp 3 HD TTS Fehler (${resp.status}): ${await resp.text()}`);
    }
    const data = await resp.json();
    fs.mkdirSync(path.dirname(clip.outPath), { recursive: true });
    fs.writeFileSync(clip.outPath, Buffer.from(data.audioContent, 'base64'));
    return;
  }

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY oder GOOGLE_CLOUD_TTS_KEY fehlt in .env / Umgebungsvariablen');
  }

  let modelIdx = 0;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const model = GEMINI_TTS_MODELS[modelIdx];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: clip.prompt }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: VOICE_GEMINI },
            },
          },
        },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      if (
        (resp.status === 404 ||
          errText.includes('requests_per_model_per_day') ||
          errText.includes('per day limit exceeded')) &&
        modelIdx < GEMINI_TTS_MODELS.length - 1
      ) {
        modelIdx++;
        console.warn(`[TTS] Wechsle Modell auf ${GEMINI_TTS_MODELS[modelIdx]}...`);
        attempt--;
        continue;
      }
      if (resp.status === 429) {
        const waitMs = 10000 * attempt;
        console.warn(`[TTS 429] Warte ${waitMs / 1000}s (Versuch ${attempt}/6)...`);
        await sleep(waitMs);
        continue;
      }
      if (attempt === 6) {
        throw new Error(`Gemini TTS Fehler (${resp.status}): ${errText}`);
      }
      await sleep(3000);
      continue;
    }

    const data = await resp.json();
    const part = data.candidates?.[0]?.content?.parts?.[0];
    if (!part?.inlineData?.data) {
      throw new Error(`Gemini TTS (${model}) lieferte keine Audio-Daten`);
    }
    encodeToMp3(
      Buffer.from(part.inlineData.data, 'base64'),
      part.inlineData.mimeType || 'audio/wav',
      clip.outPath
    );
    return;
  }
}

async function main() {
  console.log('=== ZahlenBlitz Herleiten-Hilfe Audio-Generator ===');
  for (let i = 0; i < DERIVE_CLIPS.length; i++) {
    const clip = DERIVE_CLIPS[i];
    console.log(`Generiere [${clip.id}] -> ${path.relative(REPO_ROOT, clip.outPath)} ...`);
    await synthesizeToMp3(clip);
    const bytes = fs.statSync(clip.outPath).size;
    const duration = getAudioDurationSec(clip.outPath);
    console.log(`✓ [${clip.id}] fertig (${(bytes / 1024).toFixed(1)} KB, ${duration.toFixed(2)}s)`);
    if (i < DERIVE_CLIPS.length - 1) {
      await sleep(2500);
    }
  }
}

main().catch((err) => {
  console.error('Fehler beim Erzeugen der Herleiten-Audios:', err);
  process.exit(1);
});
