import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { AccessToken } from 'livekit-server-sdk';
import { verifyFirebaseIdToken } from './server/firebaseAuthVerify.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';
const SUPER_ADMIN_EMAIL = 'abdikariimabdiaziiz91@gmail.com';

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function apiRateLimiter(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 150;

  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + windowMs });
    next();
    return;
  }

  if (entry.count >= maxRequests) {
    res.status(429).json({
      error: 'Too many requests. Please wait a moment before trying again.',
    });
    return;
  }

  entry.count += 1;
  next();
}

function getSystemCapabilities() {
  const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const firebaseConfigured = fs.existsSync(firebaseConfigPath);
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  const livekitConfigured = Boolean(
    process.env.LIVEKIT_URL?.trim() &&
      process.env.LIVEKIT_API_KEY?.trim() &&
      process.env.LIVEKIT_API_SECRET?.trim()
  );

  return {
    app: 'MidnimoWllApp',
    serverOnline: true,
    firebaseConfigured,
    firebaseStorageConfigured: firebaseConfigured,
    geminiConfigured,
    livekitConfigured,
    timestamp: new Date().toISOString(),
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'MidnimoWllApp',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/capabilities', (_req, res) => {
    res.json(getSystemCapabilities());
  });

  // LiveKit Room Token Endpoint (Requires verified Firebase user + Firestore room authorization + LiveKit env vars)
  app.post('/api/livekit/token', async (req, res) => {
    try {
      const user = await verifyFirebaseIdToken(req.headers.authorization);
      const rawBearer = req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : '';
      if (!user || !user.emailVerified || !rawBearer) {
        res.status(401).json({
          error: 'Verified authentication is required to join audio/video rooms.',
        });
        return;
      }

      const lkUrl = process.env.LIVEKIT_URL?.trim();
      const lkKey = process.env.LIVEKIT_API_KEY?.trim();
      const lkSecret = process.env.LIVEKIT_API_SECRET?.trim();

      if (!lkUrl || !lkKey || !lkSecret) {
        res.status(503).json({
          error:
            'LiveKit is not configured on the server. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in environment secrets.',
          code: 'LIVEKIT_UNCONFIGURED',
        });
        return;
      }

      const { roomName, participantName } = req.body as {
        roomName?: string;
        participantName?: string;
      };

      if (
        !roomName ||
        typeof roomName !== 'string' ||
        !/^[a-zA-Z0-9_\-]{3,128}$/.test(roomName)
      ) {
        res.status(400).json({ error: 'Invalid room name.' });
        return;
      }

      const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
      if (!fs.existsSync(firebaseConfigPath)) {
        res.status(503).json({ error: 'Firebase configuration missing on server.' });
        return;
      }
      const fbCfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (!fbCfg.projectId || !fbCfg.firestoreDatabaseId) {
        res.status(503).json({ error: 'Incomplete Firebase configuration on server.' });
        return;
      }

      const fsBase = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/${fbCfg.firestoreDatabaseId}/documents`;
      const fetchFsDoc = async (docPath: string) => {
        const resp = await fetch(`${fsBase}/${docPath}`, {
          headers: { Authorization: `Bearer ${rawBearer}` },
        });
        if (!resp.ok) return null;
        return (await resp.json()) as {
          fields?: Record<string, { stringValue?: string }>;
        };
      };

      let roomAdmin = false;

      if (roomName.startsWith('call_')) {
        const callId = roomName.slice(5);
        const callDoc = await fetchFsDoc(`calls/${encodeURIComponent(callId)}`);
        const callerUid = callDoc?.fields?.callerUid?.stringValue;
        const calleeUid = callDoc?.fields?.calleeUid?.stringValue;
        const callStatus = callDoc?.fields?.status?.stringValue;
        if (
          !callDoc ||
          (callerUid !== user.uid && calleeUid !== user.uid) ||
          (callStatus !== 'ringing' && callStatus !== 'active')
        ) {
          res.status(403).json({ error: 'You are not authorized for this call room.' });
          return;
        }
      } else if (roomName.startsWith('meeting_')) {
        const meetingId = roomName.slice(8);
        const mtgDoc = await fetchFsDoc(`meetings/${encodeURIComponent(meetingId)}`);
        const hostUid = mtgDoc?.fields?.hostUid?.stringValue;
        const mtgStatus = mtgDoc?.fields?.status?.stringValue;
        if (!mtgDoc || mtgStatus === 'ended') {
          res.status(403).json({ error: 'Meeting not found or already ended.' });
          return;
        }
        if (hostUid === user.uid) {
          roomAdmin = true;
        } else {
          const partDoc = await fetchFsDoc(
            `meetings/${encodeURIComponent(meetingId)}/participants/${encodeURIComponent(user.uid)}`
          );
          const partStatus = partDoc?.fields?.status?.stringValue;
          if (partStatus !== 'admitted') {
            res.status(403).json({ error: 'Host admission is required before joining media.' });
            return;
          }
        }
      } else {
        res.status(403).json({ error: 'Unrecognized room type.' });
        return;
      }

      const displayName =
        typeof participantName === 'string' && participantName.trim().length > 0
          ? participantName.trim().slice(0, 80)
          : user.email || user.uid;

      const at = new AccessToken(lkKey, lkSecret, {
        identity: user.uid,
        name: displayName,
        ttl: '2h',
      });

      at.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        roomAdmin,
      });

      const token = await at.toJwt();
      res.json({ token, url: lkUrl, roomName });
    } catch (err) {
      console.error('LiveKit token error:', err);
      res.status(500).json({ error: 'Failed to generate LiveKit room token.' });
    }
  });

  // Responsible AI Security Assistant (Public content / report analysis only, never reads private chats)
  app.post('/api/security/analyze', async (req, res) => {
    try {
      const user = await verifyFirebaseIdToken(req.headers.authorization);
      if (!user || !user.emailVerified) {
        res.status(401).json({ error: 'Verified sign-in required.' });
        return;
      }

      const { contentType, textExcerpt, contextReason } = req.body as {
        contentType?: string;
        textExcerpt?: string;
        contextReason?: string;
      };

      if (!textExcerpt || typeof textExcerpt !== 'string' || textExcerpt.trim().length === 0) {
        res.status(400).json({ error: 'Text excerpt is required for security analysis.' });
        return;
      }

      const isSuperAdmin = user.email === SUPER_ADMIN_EMAIL;
      if (!isSuperAdmin && contentType !== 'reported_content' && contentType !== 'public_post') {
        res.status(403).json({
          error: 'Only authorized reports or public channel/group posts may be scanned.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in server secrets.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const sanitizedExcerpt = textExcerpt.slice(0, 1500);
      const sanitizedReason = typeof contextReason === 'string' ? contextReason.slice(0, 300) : 'Routine safety review';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this ${contentType || 'public_post'} excerpt for spam, phishing links, impersonation, scam patterns, or harmful abuse. Context: ${sanitizedReason}\n\nExcerpt:\n${sanitizedExcerpt}`,
        config: {
          systemInstruction:
            'You are the MidnimoWllApp Security Assistant. You assist human moderators by classifying spam, phishing, suspicious links, and abuse in public posts or user-submitted reports. Never recommend automatic account deletion without human review.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskLevel: {
                type: Type.STRING,
                description: 'low, medium, or high',
              },
              categories: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Detected categories such as spam, phishing, scam, harassment, or safe',
              },
              summary: {
                type: Type.STRING,
                description: 'Concise neutral explanation for a human moderator',
              },
              recommendedHumanAction: {
                type: Type.STRING,
                description: 'Suggested next step for human review only',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
      res.json({
        riskLevel: parsed.riskLevel || 'low',
        categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        summary: parsed.summary || 'Analysis completed.',
        recommendedHumanAction: parsed.recommendedHumanAction || 'Human moderator review.',
      });
    } catch (err) {
      console.error('Security assistant error:', err);
      res.status(500).json({ error: 'Security analysis failed.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MidnimoWllApp server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MidnimoWllApp server:', err);
  process.exit(1);
});
