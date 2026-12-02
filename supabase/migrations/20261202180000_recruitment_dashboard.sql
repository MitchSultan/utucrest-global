-- =============================================================================
-- UTUCREST GLOBAL WORKFORCE — Recruitment Agency Dashboard (Additive Migration)
-- Strictly additive: CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, backfill.
-- Never drops existing tables, columns, or working public RPCs.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EMPLOYERS / CLIENTS CRM
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.employers (
  id                         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                       TEXT NOT NULL,
  sector                     TEXT,
  country                    TEXT NOT NULL DEFAULT 'Kenya',
  county_or_city             TEXT,
  corridor                   TEXT NOT NULL DEFAULT 'Kenya'
    CHECK (corridor IN ('Kenya', 'Europe', 'Middle East', 'Asia')),
  service_model              TEXT NOT NULL DEFAULT 'recruitment'
    CHECK (service_model IN ('recruitment', 'outsourcing_eor', 'training', 'hr_consulting')),
  contact_name               TEXT,
  contact_email              TEXT,
  contact_phone              TEXT,
  website                    TEXT,
  status                     TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('lead', 'active', 'paused', 'closed')),
  contract_notes             TEXT,
  compliance_verified        BOOLEAN NOT NULL DEFAULT false,
  zero_fee_agreement_signed  BOOLEAN NOT NULL DEFAULT false,
  assigned_recruiter         TEXT,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employers_status ON public.employers(status);
CREATE INDEX IF NOT EXISTS idx_employers_corridor ON public.employers(corridor);

-- -----------------------------------------------------------------------------
-- 2. ADDITIVE COLUMNS ON EXISTING TABLES (candidates, jobs, job_applications)
-- -----------------------------------------------------------------------------
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS county TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'Kenya',
  ADD COLUMN IF NOT EXISTS destination_preference TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'talent_pool',
  ADD COLUMN IF NOT EXISTS assigned_recruiter TEXT,
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_shortlisted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS compliance_good_conduct_status TEXT NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS compliance_medical_status TEXT NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS references_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS consent_recorded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_reviewed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_candidates_archived ON public.candidates(is_archived);
CREATE INDEX IF NOT EXISTS idx_candidates_shortlisted ON public.candidates(is_shortlisted);
CREATE INDEX IF NOT EXISTS idx_candidates_county ON public.candidates(county);
CREATE INDEX IF NOT EXISTS idx_candidates_source ON public.candidates(source);

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS is_urgent BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS destination_corridor TEXT NOT NULL DEFAULT 'Kenya',
  ADD COLUMN IF NOT EXISTS required_skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS employer_id UUID REFERENCES public.employers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_recruiter TEXT,
  ADD COLUMN IF NOT EXISTS filled_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_jobs_featured_urgent ON public.jobs(is_featured, is_urgent);
CREATE INDEX IF NOT EXISTS idx_jobs_corridor ON public.jobs(destination_corridor);

ALTER TABLE public.job_applications
  ADD COLUMN IF NOT EXISTS assigned_recruiter TEXT,
  ADD COLUMN IF NOT EXISTS match_score INT,
  ADD COLUMN IF NOT EXISTS stage_updated_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'website';

-- -----------------------------------------------------------------------------
-- 3. CANDIDATE PROFILE EXTENSIONS (Certifications, Documents, Evaluations, Assessments, Notes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.candidate_certifications (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id      UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  issuing_body      TEXT,
  issued_year       INT,
  expiry_year       INT,
  credential_status TEXT NOT NULL DEFAULT 'declared'
    CHECK (credential_status IN ('declared', 'verified', 'expired')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_candidate_certs_candidate ON public.candidate_certifications(candidate_id);

-- Stores CVs, cover letters, portfolios, and training certificates only.
-- Never store passports, national IDs, or original identity documents.
CREATE TABLE IF NOT EXISTS public.candidate_documents (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  doc_type     TEXT NOT NULL DEFAULT 'cv'
    CHECK (doc_type IN ('cv', 'cover_letter', 'portfolio', 'training_certificate', 'other')),
  file_name    TEXT NOT NULL,
  file_url     TEXT NOT NULL,
  version      INT NOT NULL DEFAULT 1,
  is_primary   BOOLEAN NOT NULL DEFAULT false,
  uploaded_by  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_candidate_docs_candidate ON public.candidate_documents(candidate_id);

CREATE TABLE IF NOT EXISTS public.candidate_evaluations (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id        UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  job_id              UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  evaluator_email     TEXT NOT NULL,
  evaluator_name      TEXT,
  communication_score INT NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  skills_score        INT NOT NULL CHECK (skills_score BETWEEN 1 AND 5),
  attitude_score      INT NOT NULL CHECK (attitude_score BETWEEN 1 AND 5),
  readiness_score     INT NOT NULL CHECK (readiness_score BETWEEN 1 AND 5),
  overall_score       NUMERIC(3,2) NOT NULL,
  recommendation      TEXT NOT NULL DEFAULT 'consider'
    CHECK (recommendation IN ('strong_yes', 'yes', 'consider', 'no')),
  comments            TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_candidate_evals_candidate ON public.candidate_evaluations(candidate_id);

CREATE TABLE IF NOT EXISTS public.candidate_assessments (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id  UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL DEFAULT 'Technical',
  score_percent INT NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  pass_mark     INT NOT NULL DEFAULT 70 CHECK (pass_mark BETWEEN 0 AND 100),
  passed        BOOLEAN NOT NULL DEFAULT true,
  assessed_at   DATE NOT NULL DEFAULT CURRENT_DATE,
  notes         TEXT,
  created_by    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_candidate_assessments_candidate ON public.candidate_assessments(candidate_id);

CREATE TABLE IF NOT EXISTS public.candidate_notes (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  author_email TEXT NOT NULL,
  note         TEXT NOT NULL,
  is_pinned    BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_candidate_notes_candidate ON public.candidate_notes(candidate_id);

-- -----------------------------------------------------------------------------
-- 4. INTERVIEWS & SCHEDULING
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.interviews (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id     UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  job_id           UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  application_id   UUID REFERENCES public.job_applications(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  interview_type   TEXT NOT NULL DEFAULT 'screening'
    CHECK (interview_type IN ('screening', 'technical', 'employer_panel', 'orientation', 'final')),
  scheduled_at     TIMESTAMPTZ NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 30,
  location_or_link TEXT,
  interviewer      TEXT,
  status           TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show', 'rescheduled')),
  rating           INT CHECK (rating BETWEEN 1 AND 5),
  feedback         TEXT,
  created_by       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_interviews_scheduled_at ON public.interviews(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_interviews_candidate ON public.interviews(candidate_id);
CREATE INDEX IF NOT EXISTS idx_interviews_status ON public.interviews(status);

-- -----------------------------------------------------------------------------
-- 5. COMMUNICATIONS / MESSAGES LOG & EMAIL TEMPLATES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.communications (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE CASCADE,
  employer_id  UUID REFERENCES public.employers(id) ON DELETE SET NULL,
  channel      TEXT NOT NULL DEFAULT 'email'
    CHECK (channel IN ('email', 'whatsapp', 'call', 'sms')),
  direction    TEXT NOT NULL DEFAULT 'outbound'
    CHECK (direction IN ('outbound', 'inbound', 'note')),
  recipient    TEXT,
  subject      TEXT,
  body         TEXT NOT NULL,
  template_key TEXT,
  status       TEXT NOT NULL DEFAULT 'logged'
    CHECK (status IN ('logged', 'sent', 'failed')),
  sent_by      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_communications_candidate ON public.communications(candidate_id);
CREATE INDEX IF NOT EXISTS idx_communications_created ON public.communications(created_at DESC);

CREATE TABLE IF NOT EXISTS public.email_templates (
  key        TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  subject    TEXT NOT NULL,
  body       TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.email_templates (key, name, subject, body)
VALUES
  (
    'interview_invite',
    'Interview Invitation',
    'Interview Invitation: {{job_title}} — UtuCrest Global Workforce',
    E'Dear {{candidate_name}},\n\nThank you for your application for {{job_title}}. We would like to invite you to an interview on {{interview_date}}.\n\nLocation / Meeting Link: {{location}}\n\nPlease remember: UtuCrest Global Workforce never charges candidates any placement or recruitment fees, and we never hold original identity documents or passports.\n\nWarm regards,\nUtuCrest Recruitment Team\n+254 713 448 062 | info@utucrestglobal.co.ke'
  ),
  (
    'congratulations',
    'Congratulations / Offer Update',
    'Congratulations on Your Selection: {{job_title}}',
    E'Dear {{candidate_name}},\n\nCongratulations! Following your interview and assessment, you have been selected to progress to the offer stage for {{job_title}} with {{employer_name}}.\n\nOur team will walk you through the written contract terms, onboarding checklist, and post-deployment welfare support before any commitment.\n\nZero fees. Transparent contracts. Full dignity.\n\nWarm regards,\nUtuCrest Global Workforce'
  ),
  (
    'rejection',
    'Application Update (Not Selected)',
    'Update on Your Application for {{job_title}}',
    E'Dear {{candidate_name}},\n\nThank you for taking the time to apply for {{job_title}} through UtuCrest Global Workforce.\n\nAfter careful review, we have moved forward with other candidates whose current experience more closely matches the immediate role requirements. Your profile remains active in our talent pool for upcoming Kenyan and international opportunities, and our Worker Readiness team is available to support your preparation.\n\nWishing you every success,\nUtuCrest Recruitment Team'
  ),
  (
    'talent_pool_welcome',
    'Talent Pool Welcome',
    'Welcome to the UtuCrest Global Workforce Talent Pool',
    E'Dear {{candidate_name}},\n\nYour profile has been received by UtuCrest Global Workforce (NEA Accredited). We will review your experience and reach out directly whenever verified local or international vacancies match your skills.\n\nReminder: UtuCrest never charges candidates placement fees.\n\nWarm regards,\nUtuCrest Global Workforce'
  )
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. TRAINING, PLACEMENTS, EOR COMPLIANCE & POST-DEPLOYMENT WELFARE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.training_records (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id       UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  module_name        TEXT NOT NULL,
  cohort             TEXT,
  status             TEXT NOT NULL DEFAULT 'enrolled'
    CHECK (status IN ('enrolled', 'in_progress', 'completed')),
  completion_percent INT NOT NULL DEFAULT 0 CHECK (completion_percent BETWEEN 0 AND 100),
  completed_at       DATE,
  trainer            TEXT,
  notes              TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_training_candidate ON public.training_records(candidate_id);

CREATE TABLE IF NOT EXISTS public.placements (
  id                           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id                 UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  job_id                       UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  employer_id                  UUID REFERENCES public.employers(id) ON DELETE SET NULL,
  employer_name                TEXT NOT NULL,
  role_title                   TEXT NOT NULL,
  corridor                     TEXT NOT NULL DEFAULT 'Kenya'
    CHECK (corridor IN ('Kenya', 'Europe', 'Middle East', 'Asia')),
  employment_model             TEXT NOT NULL DEFAULT 'direct_placement'
    CHECK (employment_model IN ('direct_placement', 'outsourced_eor')),
  deployment_date              DATE NOT NULL DEFAULT CURRENT_DATE,
  contract_transparent         BOOLEAN NOT NULL DEFAULT true,
  zero_fee_confirmed           BOOLEAN NOT NULL DEFAULT true,
  documents_returned_confirmed BOOLEAN NOT NULL DEFAULT true,
  payroll_paye_status          TEXT NOT NULL DEFAULT 'n/a' CHECK (payroll_paye_status IN ('n/a', 'active', 'pending')),
  payroll_nssf_status          TEXT NOT NULL DEFAULT 'n/a' CHECK (payroll_nssf_status IN ('n/a', 'active', 'pending')),
  payroll_ahl_status           TEXT NOT NULL DEFAULT 'n/a' CHECK (payroll_ahl_status IN ('n/a', 'active', 'pending')),
  payroll_wiba_status          TEXT NOT NULL DEFAULT 'n/a' CHECK (payroll_wiba_status IN ('n/a', 'active', 'pending')),
  status                       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'ended_early')),
  grievance_flag               BOOLEAN NOT NULL DEFAULT false,
  grievance_notes              TEXT,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_placements_candidate ON public.placements(candidate_id);
CREATE INDEX IF NOT EXISTS idx_placements_status ON public.placements(status);

CREATE TABLE IF NOT EXISTS public.welfare_checkins (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placement_id     UUID NOT NULL REFERENCES public.placements(id) ON DELETE CASCADE,
  candidate_id     UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  checkin_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  channel          TEXT NOT NULL DEFAULT 'whatsapp',
  wellbeing_status TEXT NOT NULL DEFAULT 'good'
    CHECK (wellbeing_status IN ('good', 'needs_support', 'urgent_escalation')),
  summary          TEXT NOT NULL,
  recorded_by      TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_welfare_placement ON public.welfare_checkins(placement_id);

-- -----------------------------------------------------------------------------
-- 7. FOLLOW-UP TASKS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follow_up_tasks (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title        TEXT NOT NULL,
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE CASCADE,
  job_id       UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  due_date     DATE,
  priority     TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  is_completed BOOLEAN NOT NULL DEFAULT false,
  assigned_to  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_completed_due ON public.follow_up_tasks(is_completed, due_date);

-- -----------------------------------------------------------------------------
-- 8. BACKFILL EXISTING ROWS SAFELY
-- -----------------------------------------------------------------------------
UPDATE public.candidates
SET
  consent_recorded_at = COALESCE(consent_recorded_at, created_at),
  country = COALESCE(country, 'Kenya'),
  source = COALESCE(NULLIF(source, ''), 'talent_pool'),
  destination_preference = CASE
    WHEN array_length(destination_preference, 1) IS NULL THEN
      CASE WHEN open_to_international THEN ARRAY['Kenya', 'Europe', 'Middle East', 'Asia'] ELSE ARRAY['Kenya'] END
    ELSE destination_preference
  END
WHERE consent_recorded_at IS NULL OR country IS NULL;

INSERT INTO public.candidate_documents (candidate_id, doc_type, file_name, file_url, version, is_primary, uploaded_by)
SELECT
  c.id,
  'cv',
  COALESCE(NULLIF(c.cv_filename, ''), 'Candidate-CV.pdf'),
  c.cv_url,
  1,
  true,
  'talent_pool_form'
FROM public.candidates c
WHERE c.cv_url IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.candidate_documents d
    WHERE d.candidate_id = c.id AND d.file_url = c.cv_url
  );

-- -----------------------------------------------------------------------------
-- 9. TRIGGERS FOR updated_at ON NEW TABLES
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'employers',
      'candidate_evaluations',
      'interviews',
      'training_records',
      'placements'
    ])
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgname = format('trg_%s_updated_at', tbl)
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at()',
        tbl, tbl
      );
    END IF;
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) — Admin-only protection
-- -----------------------------------------------------------------------------
ALTER TABLE public.employers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.welfare_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_up_tasks ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  pol TEXT;
BEGIN
  -- New tables: full admin management
  FOR tbl IN
    SELECT unnest(ARRAY[
      'employers',
      'candidate_certifications',
      'candidate_documents',
      'candidate_evaluations',
      'candidate_assessments',
      'candidate_notes',
      'interviews',
      'communications',
      'email_templates',
      'training_records',
      'placements',
      'welfare_checkins',
      'follow_up_tasks'
    ])
  LOOP
    pol := format('Admins can manage %s', tbl);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = pol
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
        pol, tbl
      );
    END IF;
  END LOOP;

  -- Existing tables that previously only had SELECT policies for admins
  FOR tbl IN
    SELECT unnest(ARRAY[
      'candidates',
      'candidate_skills',
      'candidate_education',
      'candidate_experience',
      'job_applications',
      'inquiries',
      'contact_messages',
      'job_alert_subscriptions',
      'activity_log',
      'site_settings',
      'sectors',
      'services'
    ])
  LOOP
    pol := format('Admins can manage %s', tbl);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = pol
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
        pol, tbl
      );
    END IF;
  END LOOP;
END;
$$;
