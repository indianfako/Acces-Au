import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { Content, LiveServerMessage, Modality } from '@google/genai';
import { getAi, getLiveAi } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VISUAL_MODEL = 'gemini-4-hydrogen';
const CHAT_MODEL = 'gemini-4-hydrogen';
const LIVE_MODEL = 'gemini-4-live';

function extractErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const record = err as { status?: unknown; message?: unknown };
    const status =
      typeof record.status === 'number' && record.status >= 400 && record.status < 600
        ? record.status
        : 500;
    const message =
      typeof record.message === 'string' && record.message.trim()
        ? record.message
        : 'An unexpected error occurred while contacting Gemini.';
    return { status, message };
  }
  return { status: 500, message: 'An unexpected error occurred while contacting Gemini.' };
}

interface IncomingHistoryItem {
  role: unknown;
  text: unknown;
}

function sanitizeChatHistory(rawHistory: unknown): Content[] {
  if (!Array.isArray(rawHistory)) return [];

  const validItems: Content[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const { role, text } = entry as IncomingHistoryItem;
    if ((role !== 'user' && role !== 'model') || typeof text !== 'string' || !text.trim()) {
      continue;
    }
    // Gemini chat history should begin with a user turn.
    if (validItems.length === 0 && role !== 'user') {
      continue;
    }
    validItems.push({
      role,
      parts: [{ text }],
    });
  }
  return validItems;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/visual/analyze', async (req, res) => {
    const { imageBase64, mimeType, prompt } = req.body ?? {};

    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      res.status(400).json({ error: 'imageBase64 is required.' });
      return;
    }
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000) {
      res.status(400).json({ error: 'A valid prompt is required.' });
      return;
    }

    const resolvedMimeType =
      typeof mimeType === 'string' && ALLOWED_IMAGE_MIME_TYPES.has(mimeType)
        ? mimeType
        : 'image/jpeg';

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1] ?? ''
      : imageBase64;

    if (!cleanBase64) {
      res.status(400).json({ error: 'Invalid image data.' });
      return;
    }

    try {
      const response = await getAi().models.generateContent({
        model: VISUAL_MODEL,
        contents: {
          parts: [
            { inlineData: { mimeType: resolvedMimeType, data: cleanBase64 } },
            { text: prompt },
          ],
        },
      });

      res.json({ text: response.text ?? '' });
    } catch (err) {
      console.error('Visual analyze error:', err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    const { message, history } = req.body ?? {};

    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'message is required.' });
      return;
    }

    let sseStarted = false;
    try {
      const ai = getAi();
      const chat = ai.chats.create({
        model: CHAT_MODEL,
        history: sanitizeChatHistory(history),
        config: {
          systemInstruction:
            'You are a helpful accessibility assistant. Provide clear, concise answers.',
        },
      });

      const streamResponse = await chat.sendMessageStream({ message });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();
      sseStarted = true;

      for await (const chunk of streamResponse) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      console.error('Chat error:', err);
      const { status, message: errMsg } = extractErrorMessage(err);
      if (!sseStarted) {
        res.status(status).json({ error: errMsg });
      } else {
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
      }
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(distDir);

  if (!hasDist && process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(path.join(distDir, 'index.html'));
        return;
      }
      next();
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host || 'localhost'}`);
    if (url.pathname === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getLiveAi>['live']['connect']>> | null =
      null;
    let clientClosed = false;

    const closeSession = () => {
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
        liveSession = null;
      }
    };

    clientWs.on('close', () => {
      clientClosed = true;
      closeSession();
    });

    clientWs.on('error', () => {
      clientClosed = true;
      closeSession();
    });

    try {
      const liveAi = getLiveAi();
      const session = await liveAi.live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction:
            'You are AccessAI, a helpful, friendly accessibility assistant. Keep responses concise and clear. If the user asks for help seeing, ask them to switch to Visual Mode.',
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientClosed || clientWs.readyState !== WebSocket.OPEN) return;

            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ type: 'audio', audio: part.inlineData.data }));
              }
            }

            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }
          },
          onclose: () => {
            if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
          onerror: (err) => {
            console.error('Gemini Live Error:', err);
            if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  error: 'Connection error. Please try again.',
                })
              );
              clientWs.close();
            }
          },
        },
      });

      if (clientClosed || clientWs.readyState !== WebSocket.OPEN) {
        session.close();
        return;
      }

      liveSession = session;

      clientWs.on('message', (rawData) => {
        if (!liveSession) return;
        try {
          const parsed = JSON.parse(rawData.toString());
          if (typeof parsed?.audio === 'string' && parsed.audio.length > 0) {
            liveSession.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          }
        } catch (err) {
          console.error('Invalid client Live payload:', err);
        }
      });

      clientWs.send(JSON.stringify({ type: 'ready' }));
    } catch (err) {
      console.error('Failed to establish Gemini Live session:', err);
      const { message } = extractErrorMessage(err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', error: message }));
        clientWs.close();
      }
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
