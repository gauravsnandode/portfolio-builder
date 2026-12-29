// Sound for the help video: a spoken line for each caption, and quiet music made here from plain tones.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import ffmpeg from "ffmpeg-static";

const KEY = process.env.LLM_API_KEY;
const seconds = (file) => {
  const [, h, m, s] = spawnSync(ffmpeg, ["-i", file], { encoding: "utf8" }).stderr.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return h * 3600 + m * 60 + Number(s);
};

/** The spoken line as a file. Made once with Gemini and kept in scripts/voice, so only changed lines cost anything. */
export async function voice(text) {
  const file = `scripts/voice/${createHash("sha256").update(text).digest("hex").slice(0, 12)}.m4a`;
  for (let attempt = 1; !existsSync(file); attempt++) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST", headers: { "x-goog-api-key": KEY, "content-type": "application/json" }, signal: AbortSignal.timeout(40_000),
      body: JSON.stringify({
        model: attempt % 2 ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts", store: false, response_format: { type: "audio" }, generation_config: { speech_config: [{ voice: "Kore" }] },
        input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: "warm, clear and friendly, at an easy pace" }] }] }],
      }),
    });
    const data = await res.json();
    const audio = data.steps?.flatMap((s) => s.content ?? []).findLast((c) => c.type === "audio")?.data;
    if (audio) {
      writeFileSync(`${file}.wav`, Buffer.from(audio, "base64"));
      spawnSync(ffmpeg, ["-y", "-loglevel", "error", "-i", `${file}.wav`, "-af", "silenceremove=start_periods=1:start_threshold=-45dB", "-c:a", "aac", "-b:a", "96k", file]);
      rmSync(`${file}.wav`);
    } else if (attempt >= 6) throw new Error(`No speech: ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
    else { console.log(`speech ${res.status}, trying again`); await wait(4000 * attempt); }
  }
  return { file, seconds: seconds(file) };
}

/** Soft plucked notes over four chords, as a mono WAV. */
export function music(file, length) {
  const rate = 44100, out = new Float32Array(Math.ceil(length * rate)), beat = 60 / 92;
  const note = (at, midi, volume, decay) => {
    const f = 440 * 2 ** ((midi - 69) / 12), from = Math.floor(at * rate);
    for (let i = 0; i < decay * 5 * rate && from + i < out.length; i++) {
      const t = i / rate, w = 2 * Math.PI * f * t;
      out[from + i] += volume * Math.min(1, t / 0.006) * (Math.sin(w) * Math.exp(-t / decay) + 0.25 * Math.sin(w * 4) * Math.exp(-t / (decay * 0.2)));
    }
  };
  const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], order = [0, 2, 1, 3, 2, 1, 3, 2];
  for (let bar = 0, at = 0; at < length; bar++, at += beat * 4) {
    const chord = chords[bar % 4];
    note(at, chord[0] - 12, 0.3, 0.9); note(at + beat * 2.5, chord[0] - 12, 0.18, 0.6);
    order.forEach((n, i) => { if ((bar + i) % 5 !== 3) note(at + (i * beat) / 2, chord[n] + 12, i % 4 ? 0.13 : 0.19, 0.38); });
  }
  const pcm = Buffer.alloc(out.length * 2);
  out.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * Math.min(1, (length - i / rate) / 2.5))) * 32000), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF"); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
  writeFileSync(file, Buffer.concat([head, pcm]));
}
