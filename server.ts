import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const MAX_CACHE_ENTRIES = 120;
const DISK_CACHE_DIR = path.resolve(__dirname, '.tts-cache');

try {
  fs.mkdirSync(DISK_CACHE_DIR, { recursive: true });
} catch {
  // Ignore if read-only filesystem
}

// speechMetadata and speechConfig require v1beta on @google/genai 3.x
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsCache = new Map<string, Buffer>();
const pendingTts = new Map<string, Promise<Buffer>>();
let quotaCooldownUntil = 0;

function getDiskCachePath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex').slice(0, 32);
  return path.join(DISK_CACHE_DIR, `${hash}.wav`);
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota');
}

async function generateHindiSpeechWav(
  text: string,
  voiceName: string,
  style: string
): Promise<Buffer> {
  const cacheKey = `${voiceName}::${style}::${text}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const diskPath = getDiskCachePath(cacheKey);
  try {
    if (fs.existsSync(diskPath)) {
      const diskBuf = fs.readFileSync(diskPath);
      if (diskBuf.length > 100) {
        ttsCache.set(cacheKey, diskBuf);
        return diskBuf;
      }
    }
  } catch {
    // Ignore disk cache read errors
  }

  if (!ttsAi) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  if (Date.now() < quotaCooldownUntil) {
    const err = new Error('TTS daily quota reached');
    (err as Error & { statusCode?: number }).statusCode = 429;
    throw err;
  }

  const inflight = pendingTts.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const task = (async () => {
    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: `${style}. Speak in natural Indian Hindi. Pronounce 'LUV' as 'Love' (लव). Read the complete sentence clearly.`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('No audio returned from TTS model');
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      if (ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, wavBuffer);

      try {
        fs.writeFileSync(diskPath, wavBuffer);
      } catch {
        // Ignore disk cache write errors
      }

      return wavBuffer;
    } catch (err) {
      if (isQuotaError(err)) {
        // Pause server TTS requests for 10 minutes after hitting 429 quota
        quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
        const quotaErr = new Error('TTS quota exceeded');
        (quotaErr as Error & { statusCode?: number }).statusCode = 429;
        throw quotaErr;
      }
      throw err;
    }
  })();

  pendingTts.set(cacheKey, task);
  try {
    return await task;
  } finally {
    pendingTts.delete(cacheKey);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const rawVoice =
        typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : 'Puck';
      const rawStyle =
        typeof req.body?.style === 'string'
          ? req.body.style.trim()
          : 'Energetic Indian Hindi arcade voice acting';

      if (!rawText || rawText.length > 320) {
        res.status(400).json({ error: 'Invalid dialogue text' });
        return;
      }

      const voiceName = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Puck';
      const style = rawStyle.slice(0, 140) || 'Expressive Indian Hindi voice acting';

      const wavBuffer = await generateHindiSpeechWav(rawText, voiceName, style);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(wavBuffer);
    } catch (err) {
      const statusCode =
        (err as Error & { statusCode?: number }).statusCode ||
        (isQuotaError(err) ? 429 : !ttsAi ? 503 : 502);
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      res.status(statusCode).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LUV - CRAZY DRIVE server running on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
