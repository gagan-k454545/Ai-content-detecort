# AI Detector SaaS

Detect AI-generated content and plagiarism in PDF/TXT documents.
Built with Next.js 14, FastAPI, GPT-2, sentence-transformers, and Supabase.

---

## Launch in 3 Steps

### Step 1 — Supabase Setup (do once)
1. Create project at https://supabase.com
2. **SQL Editor** → paste entire `supabase_schema.sql` → click Run
   _(This creates tables, storage bucket, policies, and sample data)_
3. **Settings → API** → copy 3 values:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon/public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - service_role key → `SUPABASE_SERVICE_KEY` (Python service only)

### Step 2 — Run Next.js
```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, API_SECRET_KEY

npm install
npm run dev
# → http://localhost:3000
```

### Step 3 — Run Python AI Service
```bash
cd python-service
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_KEY, API_SECRET_KEY (same as Next.js)

uvicorn main:app --reload --port 8000
# → http://localhost:8000/docs  (interactive API docs)
```

Both must run at the same time locally.

---

## Deploy to Production

### Python Service → Railway
1. Push `python-service/` folder to a GitHub repo
2. railway.app → New Project → Deploy from GitHub → select that repo
3. Add environment variables in Railway dashboard
4. Copy your Railway URL (e.g. `https://ai-detector.railway.app`)

### Next.js → Vercel
1. Push entire project to GitHub
2. vercel.com → Import → select repo
3. Add environment variables:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   PYTHON_SERVICE_URL=https://your-service.railway.app
   API_SECRET_KEY=...   ← same secret as Railway
   ```
4. Deploy

---

## How It Works

```
User uploads PDF on homepage
    ↓
POST /api/upload  (Next.js)
    → saves to Supabase Storage
    → inserts report row  (status: pending)
    → calls Python service  (fire and forget)
    → returns { reportId }

Browser polls GET /api/reports/:id every 3 seconds

Python service (async):
    → downloads PDF from Supabase Storage
    → extracts text (PyMuPDF)
    → splits into paragraphs + sentences
    → GPT-2 perplexity per paragraph
    → burstiness + stylometric scoring
    → sentence embeddings (sentence-transformers)
    → cosine similarity vs corpus (pgvector)
    → updates report  (status: completed)

Browser sees completed → redirects to /report/:id
    → shows AI score, plagiarism score, paragraph breakdown
```

---

## Project Structure

```
/
├── src/
│   ├── app/
│   │   ├── page.tsx                     ← Homepage (upload)
│   │   ├── report/[id]/page.tsx         ← Report detail ← YOU ARE HERE after analysis
│   │   ├── dashboard/page.tsx           ← All reports
│   │   └── api/
│   │       ├── upload/route.ts          ← POST /api/upload
│   │       └── reports/
│   │           ├── route.ts             ← GET /api/reports
│   │           └── [id]/route.ts        ← GET /api/reports/:id (polling)
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── Hero.tsx
│   │   ├── Features.tsx
│   │   ├── FileUpload.tsx               ← Drag-drop + progress + polling
│   │   ├── DashboardPage.tsx            ← Reports table + stats
│   │   └── ReportPage.tsx               ← Full report with paragraph scores
│   ├── lib/supabase.ts
│   └── types/index.ts
│
├── python-service/
│   ├── main.py                          ← FastAPI app
│   ├── detector/
│   │   ├── ai_detector.py               ← GPT-2 + burstiness + stylometric
│   │   ├── plagiarism_detector.py       ← Embeddings + cosine similarity
│   │   └── pdf_extractor.py             ← PyMuPDF text extraction
│   ├── routes/analysis.py               ← /analyze endpoints
│   ├── models/schemas.py                ← Pydantic models
│   ├── utils/supabase_client.py         ← Supabase integration
│   ├── requirements.txt
│   └── Dockerfile                       ← For Railway deployment
│
├── supabase_schema.sql                  ← Run this first in Supabase SQL Editor
├── .env.example                         ← Copy to .env.local
└── package.json
```

---

## Pages

| URL | What it shows |
|---|---|
| `/` | Landing page with upload |
| `/dashboard` | All reports with scores |
| `/report/:id` | Full analysis report |

---

## Week 2 Plan
- Fine-tune classifier on labeled AI vs human dataset
- Add web plagiarism check (SerpAPI)
- Stripe payments + usage limits
- User authentication (Supabase Auth)
