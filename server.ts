import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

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

async function fetchImageUrlAsBase64(
  imageUrl: string
): Promise<{ base64: string; mimeType: string }> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(imageUrl);
  } catch {
    throw new Error('Invalid image URL provided.');
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Unsupported image URL protocol.');
  }

  const response = await fetch(parsedUrl.toString());
  if (!response.ok) {
    throw new Error(`Failed to fetch crop image (${response.status}).`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const mimeType = contentType.split(';')[0].trim();
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return { base64, mimeType };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/analyze-crop', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable crop photo analysis.',
      });
      return;
    }

    try {
      const body = req.body as {
        imageBase64?: string;
        mimeType?: string;
        imageUrl?: string;
        cropName?: string;
        location?: {
          village?: string;
          district?: string;
          state?: string;
        };
      };

      let base64Data = body.imageBase64?.trim() || '';
      let mimeType = body.mimeType?.trim() || 'image/jpeg';

      if (!base64Data && body.imageUrl) {
        const fetched = await fetchImageUrlAsBase64(body.imageUrl.trim());
        base64Data = fetched.base64;
        mimeType = fetched.mimeType;
      }

      if (!base64Data) {
        res.status(400).json({
          error: 'Please provide a crop photo (imageBase64 or imageUrl) to analyze.',
        });
        return;
      }

      if (base64Data.includes(',')) {
        base64Data = base64Data.split(',')[1] || base64Data;
      }

      const locationText = [
        body.location?.village,
        body.location?.district,
        body.location?.state,
      ]
        .filter(Boolean)
        .join(', ');

      const promptParts = [
        'Analyze this agricultural crop photo for a local farmers market in India.',
        body.cropName?.trim()
          ? `The farmer labeled this crop as: "${body.cropName.trim()}".`
          : 'Identify the crop shown in the photo.',
        locationText
          ? `Farm location context: ${locationText}.`
          : 'Use typical Indian local mandi / direct farm-to-buyer market pricing in INR (₹) per kg.',
        'Evaluate visible freshness, ripeness, color uniformity, size consistency, and any blemishes or damage.',
        'Return a quality grade (Grade A (Premium), Grade B (Standard), or Grade C (Fair)), a freshness score from 1 to 100, 2-4 concise visual observations, and realistic INR (₹) per kg price recommendations (minimum, maximum, and single suggested farm-direct listing price).',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: promptParts,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are an experienced Indian agricultural produce grader and mandi market price advisor. Provide honest, practical grading and realistic INR/kg pricing based strictly on what is visible in the crop image.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedCropName: {
                type: Type.STRING,
                description: 'Specific name of the crop or produce visible in the image.',
              },
              qualityGrade: {
                type: Type.STRING,
                description:
                  'One of: Grade A (Premium), Grade B (Standard), or Grade C (Fair).',
              },
              freshnessScore: {
                type: Type.INTEGER,
                description: 'Visual freshness and quality score from 1 to 100.',
              },
              visualObservations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '2 to 4 short observations about color, ripeness, blemishes, or uniformity.',
              },
              recommendedPriceMin: {
                type: Type.NUMBER,
                description: 'Minimum recommended direct-sale price in INR per kg.',
              },
              recommendedPriceMax: {
                type: Type.NUMBER,
                description: 'Maximum recommended direct-sale price in INR per kg.',
              },
              suggestedPricePerKg: {
                type: Type.NUMBER,
                description: 'Recommended balanced listing price in INR per kg.',
              },
              pricingRationale: {
                type: Type.STRING,
                description:
                  'Concise 1-2 sentence explanation of the grade and price recommendation.',
              },
            },
            required: [
              'detectedCropName',
              'qualityGrade',
              'freshnessScore',
              'visualObservations',
              'recommendedPriceMin',
              'recommendedPriceMax',
              'suggestedPricePerKg',
              'pricingRationale',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini did not return an analysis response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ analysis: parsed });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to analyze crop photo.';
      res.status(500).json({ error: message });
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
