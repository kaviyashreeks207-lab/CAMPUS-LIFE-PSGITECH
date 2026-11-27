import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { initializeApp as initializeAdminApp, getApps as getAdminApps, getApp as getAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRODUCTION_KIOSK_URL =
  'https://ais-pre-7vejzabqcfcrjbedptmeik-1011262307089.asia-east1.run.app/?page=submit';

const CATEGORIES = [
  'Hostel',
  'Classroom',
  'Canteen',
  'Transportation',
  'Wi-Fi and Internet',
  'Laboratory',
  'Library',
  'Other facilities',
] as const;

const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

const DEPARTMENT_BY_CATEGORY: Record<string, string> = {
  Hostel: 'Hostel Administration',
  Classroom: 'Academic Administration',
  Canteen: 'Canteen Management',
  Transportation: 'Transport Department',
  'Wi-Fi and Internet': 'IT Department',
  Laboratory: 'Laboratory Administration',
  Library: 'Library Administration',
  'Other facilities': 'Facilities Management',
};

interface FirebaseAppletConfig {
  projectId?: string;
}

function readFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      return parsed.projectId;
    }
    return null;
  } catch {
    return null;
  }
}

const firebaseProjectId = readFirebaseProjectId();
const adminApp = firebaseProjectId
  ? getAdminApps().length > 0
    ? getAdminApp()
    : initializeAdminApp({ projectId: firebaseProjectId })
  : null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase authentication is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Bearer authorization token.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty authorization token.' });
    return;
  }
  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(getGeminiClient());
    res.json({
      status: 'ok',
      service: 'CAMPUS VOICE 2.0',
      institution: 'PSG Institute of Technology and Applied Research (PSG iTech)',
      firebaseProjectId,
      geminiConfigured,
      productionKioskUrl: PRODUCTION_KIOSK_URL,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config/kiosk', (_req: Request, res: Response) => {
    const envAppUrl = process.env.APP_URL?.trim();
    const validEnvUrl =
      envAppUrl && envAppUrl !== 'MY_APP_URL' && !envAppUrl.includes('localhost')
        ? `${envAppUrl.replace(/\/$/, '')}/?page=submit`
        : null;
    res.json({
      productionUrl: PRODUCTION_KIOSK_URL,
      environmentUrl: validEnvUrl,
    });
  });

  app.post(
    '/api/ai/categorize',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const locationType = typeof req.body?.locationType === 'string' ? req.body.locationType.trim() : 'College';

      if (description.length < 10 || description.length > 2000) {
        res.status(400).json({ error: 'Description must be between 10 and 2000 characters.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          configured: false,
          error: 'Gemini AI key is not configured on the server. Use manual category and priority selection.',
        });
        return;
      }

      try {
        const prompt = [
          'You are an intake triage assistant for PSG Institute of Technology and Applied Research (PSG iTech) in Coimbatore.',
          `Location Type: ${locationType}`,
          `Student Complaint Description: """${description}"""`,
          `Allowed Categories: ${CATEGORIES.join(', ')}`,
          `Allowed Priorities: ${PRIORITIES.join(', ')}`,
          `Department Mapping: ${JSON.stringify(DEPARTMENT_BY_CATEGORY)}`,
          'Classify the complaint into one exact category, priority, matching department, sentiment (Calm, Concerned, Frustrated, Urgent), and a concise 1-sentence summary.',
        ].join('\n');

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestedCategory: { type: Type.STRING },
                suggestedPriority: { type: Type.STRING },
                suggestedDepartment: { type: Type.STRING },
                sentiment: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: [
                'suggestedCategory',
                'suggestedPriority',
                'suggestedDepartment',
                'sentiment',
                'summary',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          suggestedCategory?: string;
          suggestedPriority?: string;
          suggestedDepartment?: string;
          sentiment?: string;
          summary?: string;
        };

        const suggestedCategory = CATEGORIES.includes(parsed.suggestedCategory as (typeof CATEGORIES)[number])
          ? (parsed.suggestedCategory as string)
          : 'Other facilities';

        const suggestedPriority = PRIORITIES.includes(parsed.suggestedPriority as (typeof PRIORITIES)[number])
          ? (parsed.suggestedPriority as string)
          : 'Medium';

        const suggestedDepartment =
          DEPARTMENT_BY_CATEGORY[suggestedCategory] || 'Facilities Management';

        res.json({
          configured: true,
          suggestedCategory,
          suggestedPriority,
          suggestedDepartment,
          sentiment: typeof parsed.sentiment === 'string' ? parsed.sentiment.slice(0, 40) : 'Concerned',
          summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 220) : '',
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gemini categorization failed';
        res.status(502).json({
          configured: true,
          error: `AI categorization failed: ${message}`,
        });
      }
    }
  );

  app.post(
    '/api/ai/summarize-feedback',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.user?.email_verified) {
        res.status(403).json({ error: 'Verified email required for administrative AI summaries.' });
        return;
      }

      const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 40) : [];
      if (items.length === 0) {
        res.status(400).json({ error: 'No anonymized complaint or feedback items provided.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          configured: false,
          error: 'Gemini AI key is not configured on the server.',
        });
        return;
      }

      try {
        const sanitized = items.map((entry: Record<string, unknown>) => ({
          category: String(entry?.category ?? '').slice(0, 60),
          department: String(entry?.department ?? '').slice(0, 80),
          location: String(entry?.location ?? '').slice(0, 120),
          status: String(entry?.status ?? '').slice(0, 30),
          rating: typeof entry?.rating === 'number' ? entry.rating : null,
          comment: String(entry?.comment ?? '').slice(0, 240),
        }));

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Summarize the key recurring campus themes, satisfaction insights, and actionable recommendations for PSG iTech administrators based strictly on these anonymized records:\n${JSON.stringify(sanitized)}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                executiveSummary: { type: Type.STRING },
                topActionItems: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['executiveSummary', 'topActionItems'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          executiveSummary?: string;
          topActionItems?: string[];
        };

        res.json({
          configured: true,
          executiveSummary: parsed.executiveSummary ?? '',
          topActionItems: Array.isArray(parsed.topActionItems) ? parsed.topActionItems.slice(0, 5) : [],
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AI summary failed';
        res.status(502).json({ configured: true, error: message });
      }
    }
  );

  app.post('/api/admin/verify-bootstrap', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const expectedKey = process.env.ADMIN_BOOTSTRAP_KEY?.trim();
    if (!expectedKey) {
      res.status(503).json({
        configured: false,
        error: 'ADMIN_BOOTSTRAP_KEY is not configured in deployment environment variables.',
      });
      return;
    }
    const providedKey = typeof req.body?.bootstrapKey === 'string' ? req.body.bootstrapKey.trim() : '';
    const expectedBuf = Buffer.from(expectedKey);
    const providedBuf = Buffer.from(providedKey);
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      res.status(403).json({ verified: false, error: 'Invalid deployment bootstrap key.' });
      return;
    }
    res.json({ verified: true, uid: req.user?.uid, email: req.user?.email });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CAMPUS VOICE 2.0 server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CAMPUS VOICE 2.0 server:', err);
  process.exit(1);
});
