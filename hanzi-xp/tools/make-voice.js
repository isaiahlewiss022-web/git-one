/*
 * Hanzi XP - tools/make-voice.js
 * Records the game's Chinese text with an ElevenLabs voice and packs the clips into voice/.
 *
 *   node tools/make-voice.js <texts.json> [maxChars]
 *
 * texts.json is a JSON array of strings, most important first (tools/voice-list.js writes one).
 * Clips already in voice/index.js are skipped, so the script can be stopped and run again, and
 * a later run with a longer list only records what is new.
 *
 * The key is never in this file or the repository. Give it in the ELEVENLABS_API_KEY variable;
 * (in a session whose network adds the key itself, leave the variable unset).
 *
 * Output:
 *   voice/pN.bin    clips laid end to end (Ogg Opus; needs ffmpeg on this machine)
 *   voice/index.js  window.HX_VOICE = { clips: { key: [pack, offset, length] } }
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFile, execFileSync, spawn } = require('child_process');

const VOICE_ID = '5eoK8NqMBsMdqUmImHNs'; // Yating Lin - Relaxed & Spontaneous
const VOICE_NAME = 'Yating Lin';
const MODEL = 'eleven_flash_v2_5';
const DIR = path.join(__dirname, '..', 'voice');
const PACK_MAX = 1500000;
const PARALLEL = 3;

// The same key the game computes in js/04-audio.js.
const voiceKey = (t) => String(t).replace(/[\s，。？！、；：“”‘’（）《》,.?!;:"'()…—\-·]/g, '');

try {
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=22050:cl=mono', '-t', '0.2', '-c:a', 'libopus', '-f', 'ogg', 'pipe:1'], { stdio: ['ignore', 'pipe', 'ignore'] });
} catch (e) {
  console.error('ffmpeg with libopus is needed on this machine.');
  process.exit(1);
}
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const maxChars = Number(process.argv[3]) || Infinity;

let index = { v: 1, voice: VOICE_NAME, type: 'audio/ogg', packs: 0, clips: {} };
const indexFile = path.join(DIR, 'index.js');
if (fs.existsSync(indexFile)) index = JSON.parse(fs.readFileSync(indexFile, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''));
function saveIndex() {
  fs.writeFileSync(indexFile, '/* Hanzi XP voice pack. Written by tools/make-voice.js. */\nwindow.HX_VOICE = ' + JSON.stringify(index) + ';\n');
}

// One clip through curl, which follows the machine's proxy settings.
function record(text) {
  return new Promise((resolve, reject) => {
    const args = ['-sS', '--max-time', '60', '-X', 'POST', `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_22050_32`, '-H', 'Content-Type: application/json', '-d', JSON.stringify({ text, model_id: MODEL, language_code: 'zh' })];
    if (process.env.ELEVENLABS_API_KEY) args.push('-H', 'xi-api-key: ' + process.env.ELEVENLABS_API_KEY);
    execFile('curl', args, { encoding: 'buffer', maxBuffer: 1 << 24 }, (err, out) => {
      if (err) return reject(new Error(String(err.message).slice(0, 200)));
      // An mp3 starts with an ID3 tag or a frame sync; anything else is an error message.
      const mp3 = out.length > 400 && ((out[0] === 0x49 && out[1] === 0x44 && out[2] === 0x33) || (out[0] === 0xff && (out[1] & 0xe0) === 0xe0));
      if (!mp3) return reject(new Error(out.toString('utf8').slice(0, 300)));
      shrink(out).then(resolve, (e) => {
        e.local = true; // a problem on this machine: never pay for the same line again
        reject(e);
      });
    });
  });
}
// Trim the silence at both ends and re-encode as Opus, a little over half the size of the mp3.
function shrink(mp3) {
  return new Promise((resolve, reject) => {
    const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.12,areverse';
    const f = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', trim, '-c:a', 'libopus', '-b:a', '20k', '-application', 'voip', '-ac', '1', '-f', 'ogg', 'pipe:1']);
    const parts = [];
    f.stdout.on('data', (d) => parts.push(d));
    f.on('error', reject);
    f.on('close', (code) => {
      const out = Buffer.concat(parts);
      if (code !== 0 || out.length < 200 || out.toString('latin1', 0, 4) !== 'OggS') return reject(new Error('ffmpeg could not convert a clip'));
      resolve(out);
    });
    f.stdin.on('error', () => {});
    f.stdin.end(mp3);
  });
}
async function recordRetry(text) {
  for (let i = 0; ; i++) {
    try {
      return await record(text);
    } catch (e) {
      if (e.local || /quota|payment_required|unauthorized|invalid_api_key/i.test(e.message) || i >= 4) throw e;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
}

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const todo = [];
  const seen = new Set(Object.keys(index.clips));
  let chars = 0;
  for (const t of list) {
    const k = voiceKey(t);
    if (!k || seen.has(k)) continue;
    if (chars + t.length > maxChars) break;
    seen.add(k);
    chars += t.length;
    todo.push(t);
  }
  console.log(`${todo.length} clips to record, ${chars} characters`);
  let pack = index.packs,
    buf = [],
    size = 0,
    done = 0,
    stop = null;
  const failed = [];
  const flush = (close) => {
    if (!size) return;
    fs.writeFileSync(path.join(DIR, 'p' + pack + '.bin'), Buffer.concat(buf));
    index.packs = pack + 1;
    saveIndex();
    if (close) {
      pack++;
      buf = [];
      size = 0;
    }
  };
  let next = 0;
  async function worker() {
    while (next < todo.length && !stop) {
      const t = todo[next++];
      let mp3;
      try {
        mp3 = await recordRetry(t);
      } catch (e) {
        // Out of credits or a bad key ends the run; one clip that will not record is skipped.
        if (/quota|payment_required|unauthorized|invalid_api_key/i.test(e.message)) {
          stop = e;
          return;
        }
        failed.push(t);
        continue;
      }
      index.clips[voiceKey(t)] = [pack, size, mp3.length];
      buf.push(mp3);
      size += mp3.length;
      done++;
      if (size > PACK_MAX) flush(true);
      else if (done % 40 === 0) flush(false);
      if (done % 200 === 0) console.log(`${done}/${todo.length}`);
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  flush(false);
  console.log(`recorded ${done} clips (${failed.length} skipped); ${Object.keys(index.clips).length} in the pack, ${index.packs} files`);
  if (failed.length) console.log('skipped: ' + failed.slice(0, 20).join(' | '));
  if (stop) {
    console.error('Stopped: ' + stop.message);
    process.exit(1);
  }
})();
