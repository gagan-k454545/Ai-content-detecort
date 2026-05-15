-- ============================================================
-- AI Detector SaaS — Full Schema (Week 2)
-- Run this ENTIRE file in Supabase SQL Editor
-- ============================================================

create extension if not exists vector;
create extension if not exists "uuid-ossp";

-- ── Reports table ─────────────────────────────────────────────────────────────
create table if not exists reports (
  id                          uuid default uuid_generate_v4() primary key,
  filename                    text not null,
  file_url                    text,
  file_size                   bigint,
  word_count                  integer,
  status                      text default 'pending'
                                check (status in ('pending','processing','completed','failed')),
  -- AI detection
  ai_score                    numeric(5,2),
  ai_label                    text,
  -- Plagiarism
  plagiarism_score            numeric(5,2),
  plagiarism_label            text,
  internal_repetition_score   numeric(5,2) default 0,
  -- Detailed results (JSONB)
  paragraph_results           jsonb,
  matched_sentences           jsonb,
  web_matches                 jsonb,
  -- Error info
  error_message               text,
  -- Timestamps
  created_at                  timestamptz default now(),
  updated_at                  timestamptz default now()
);

create index if not exists idx_reports_status     on reports(status);
create index if not exists idx_reports_created_at on reports(created_at desc);

-- Auto-update updated_at
create or replace function update_updated_at_column()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

drop trigger if exists set_updated_at on reports;
create trigger set_updated_at
  before update on reports
  for each row execute function update_updated_at_column();


-- ── Document embeddings (pgvector) ────────────────────────────────────────────
create table if not exists document_embeddings (
  id               bigserial primary key,
  doc_id           uuid references reports(id) on delete cascade,
  filename         text not null,
  sentence_index   integer not null,
  sentence         text not null,
  embedding        vector(384),
  created_at       timestamptz default now()
);

-- HNSW index for fast ANN search
create index if not exists idx_embeddings_hnsw
  on document_embeddings
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

create index if not exists idx_embeddings_doc_id on document_embeddings(doc_id);


-- ── Similarity search function ────────────────────────────────────────────────
create or replace function match_sentences(
  query_embedding  vector(384),
  match_threshold  float,
  match_count      int,
  exclude_doc_id   uuid
)
returns table (id bigint, doc_id uuid, filename text, sentence text, similarity float)
language sql stable as $$
  select de.id, de.doc_id, de.filename, de.sentence,
    1 - (de.embedding <=> query_embedding) as similarity
  from document_embeddings de
  where de.doc_id != exclude_doc_id
    and 1 - (de.embedding <=> query_embedding) > match_threshold
  order by de.embedding <=> query_embedding
  limit match_count;
$$;


-- ── Storage bucket + policies ─────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "Allow public uploads"  on storage.objects;
drop policy if exists "Allow public reads"    on storage.objects;
drop policy if exists "Allow public deletes"  on storage.objects;

create policy "Allow public uploads"
  on storage.objects for insert
  with check (bucket_id = 'documents');

create policy "Allow public reads"
  on storage.objects for select
  using (bucket_id = 'documents');

create policy "Allow public deletes"
  on storage.objects for delete
  using (bucket_id = 'documents');


-- ── Sample data ───────────────────────────────────────────────────────────────
insert into reports (
  filename, file_url, file_size, word_count, status,
  ai_score, ai_label, plagiarism_score, plagiarism_label,
  internal_repetition_score, paragraph_results, matched_sentences, web_matches
) values
(
  'ai_generated_essay.pdf', 'sample/ai_generated_essay.pdf', 45230, 892,
  'completed', 83.6, 'AI Generated', 8.2, 'Low Plagiarism', 2.1,
  '[
    {"text_preview":"Artificial intelligence has fundamentally transformed the landscape of modern society in numerous significant and multifaceted ways...","ai_score_percent":91.2,"label":"AI Generated","perplexity":21.4,"perplexity_ai_prob":0.95,"burstiness_ai_prob":0.87,"stylometric_ai_prob":0.83,"entropy_ai_prob":0.89,"repetition_ai_prob":0.76},
    {"text_preview":"Furthermore, the economic implications of widespread automation are far-reaching and require careful consideration by policymakers...","ai_score_percent":78.5,"label":"Likely AI","perplexity":36.2,"perplexity_ai_prob":0.80,"burstiness_ai_prob":0.73,"stylometric_ai_prob":0.71,"entropy_ai_prob":0.74,"repetition_ai_prob":0.62},
    {"text_preview":"In conclusion, it is important to note that these developments play a crucial role in shaping our collective future in transformative ways...","ai_score_percent":94.1,"label":"AI Generated","perplexity":18.7,"perplexity_ai_prob":0.97,"burstiness_ai_prob":0.91,"stylometric_ai_prob":0.88,"entropy_ai_prob":0.93,"repetition_ai_prob":0.85}
  ]',
  '[]', '[]'
),
(
  'human_research_paper.pdf', 'sample/human_research_paper.pdf', 128400, 2341,
  'completed', 17.8, 'Human Written', 3.1, 'Original', 0.5,
  '[
    {"text_preview":"Despite the growing body of literature, very few studies have examined the actual interplay between cognitive load and working memory constraints in real classroom settings...","ai_score_percent":19.3,"label":"Human Written","perplexity":162.4,"perplexity_ai_prob":0.10,"burstiness_ai_prob":0.14,"stylometric_ai_prob":0.18,"entropy_ai_prob":0.12,"repetition_ai_prob":0.09},
    {"text_preview":"I was honestly surprised — the data didn't support our hypothesis at all. We had to go back and rethink the entire experimental design from scratch.","ai_score_percent":6.2,"label":"Human Written","perplexity":214.8,"perplexity_ai_prob":0.04,"burstiness_ai_prob":0.07,"stylometric_ai_prob":0.05,"entropy_ai_prob":0.06,"repetition_ai_prob":0.04}
  ]',
  '[]', '[]'
),
(
  'mixed_student_submission.pdf', 'sample/mixed_student_submission.pdf', 67800, 1205,
  'completed', 54.3, 'Mixed / Uncertain', 16.7, 'Low Plagiarism', 3.8,
  '[
    {"text_preview":"The experimental results clearly show that our approach outperforms the baseline across three of the four metrics we measured...","ai_score_percent":26.4,"label":"Likely Human","perplexity":94.7,"perplexity_ai_prob":0.26,"burstiness_ai_prob":0.29,"stylometric_ai_prob":0.21,"entropy_ai_prob":0.28,"repetition_ai_prob":0.18},
    {"text_preview":"In conclusion, it is worth noting that these findings play an important role in advancing our holistic understanding of this multifaceted domain...","ai_score_percent":87.9,"label":"AI Generated","perplexity":20.1,"perplexity_ai_prob":0.93,"burstiness_ai_prob":0.82,"stylometric_ai_prob":0.89,"entropy_ai_prob":0.88,"repetition_ai_prob":0.79}
  ]',
  '[{"sentence":"plays an important role in advancing our holistic understanding","similarity":0.96,"matched_in_file":"ai_generated_essay.pdf","matched_sentence":"plays a crucial role in shaping our collective future","source_doc_id":"00000000-0000-0000-0000-000000000000"}]',
  '[]'
);
