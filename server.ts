import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const PROMPT_TEXT = `Kamu adalah asisten analis pertandingan game "Magic Chess: Go Go" (MCGG).
Analisis tangkapan layar (screenshot) game ini secara teliti.
Tugasmu:
1. Ekstrak daftar pemain lawan yang terlihat di papan skor / daftar pemain sisi kanan layar (maksimal 7 pemain lawan; jangan masukkan pemain milik pengguna sendiri jika bisa dibedakan seperti label "Saya"/"You"/bingkai emas paling atas atau tanda pemain sendiri). Jika terlihat 8 pemain total, keluarkan 7 pemain lawan.
2. Untuk setiap lawan, ekstrak:
   - "name": nickname pemain secara akurat.
   - "hp": angka HP/darah pemain (0 jika sudah mati/eliminasi/abu-abu, atau 100 jika tidak terlihat jelas).
   - "eliminated": boolean (true jika HP 0, avatar abu-abu, atau ada ikon tengkorak/eliminasi).
3. Deteksi ronde atau stage saat ini jika terlihat di bagian atas layar (misal "I-2", "I-3", "II-1", "II-4", "III-2", dsb.).
4. Periksa apakah terlihat ikon pedang silang (pertarungan aktif) atau informasi siapa sedang melawan siapa:
   - "userCurrentOpponentName": nama lawan yang sedang dihadapi oleh pemain utama (user) pada screenshot ini jika terlihat jelas (kosongkan string "" jika tidak terlihat).
   - "summaryIndonesian": ringkasan singkat 1-2 kalimat dalam Bahasa Indonesia tentang kondisi papan skor yang terdeteksi.

Kembalikan HANYA JSON sesuai skema.`;

app.post('/api/analyze-screenshot', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi pada server.' });
      return;
    }

    const { base64Data, mimeType } = req.body as {
      base64Data?: string;
      mimeType?: string;
    };

    if (!base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'Data gambar base64 tidak ditemukan.' });
      return;
    }

    const allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const safeMime =
      typeof mimeType === 'string' && allowedMimes.includes(mimeType.toLowerCase())
        ? mimeType
        : 'image/png';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { text: PROMPT_TEXT },
          {
            inlineData: {
              mimeType: safeMime,
              data: base64Data,
            },
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            stage: { type: Type.STRING },
            userCurrentOpponentName: { type: Type.STRING },
            summaryIndonesian: { type: Type.STRING },
            opponents: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  hp: { type: Type.INTEGER },
                  eliminated: { type: Type.BOOLEAN },
                },
                required: ['name', 'hp', 'eliminated'],
              },
            },
          },
          required: ['stage', 'userCurrentOpponentName', 'summaryIndonesian', 'opponents'],
        },
      },
    });

    const rawJsonText = (response.text ?? '').trim();
    if (!rawJsonText) {
      res.status(502).json({ error: 'Respons AI kosong.' });
      return;
    }

    const parsed = JSON.parse(rawJsonText);
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menganalisis screenshot.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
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
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MCGG Predictor server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
