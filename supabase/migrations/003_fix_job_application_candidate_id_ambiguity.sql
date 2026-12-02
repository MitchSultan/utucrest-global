CREATE OR REPLACE FUNCTION public.submit_job_application(
  p_job_slug TEXT,
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_message TEXT DEFAULT NULL,
  p_cv_url TEXT DEFAULT NULL,
  p_cv_filename TEXT DEFAULT NULL,
  p_consent_privacy BOOLEAN DEFAULT false
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_candidate_id UUID;
  job_record public.jobs%ROWTYPE;
  name_parts TEXT[];
  clean_email TEXT := lower(trim(p_email));
BEGIN
  IF trim(COALESCE(p_name, '')) = ''
    OR clean_email = ''
    OR trim(COALESCE(p_phone, '')) = ''
    OR NOT COALESCE(p_consent_privacy, false) THEN
    RAISE EXCEPTION 'Application details and privacy consent are required';
  END IF;

  SELECT * INTO job_record
  FROM public.jobs
  WHERE slug = p_job_slug AND status = 'published';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This job is no longer accepting applications';
  END IF;

  name_parts := regexp_split_to_array(trim(p_name), '\s+');

  INSERT INTO public.candidates (
    first_name, last_name, email, phone, cv_url, cv_filename,
    cv_uploaded_at, consent_privacy, consent_job_alerts, status
  ) VALUES (
    name_parts[1],
    COALESCE(NULLIF(array_to_string(name_parts[2:array_length(name_parts, 1)], ' '), ''), 'Candidate'),
    clean_email, trim(p_phone), p_cv_url, p_cv_filename,
    CASE WHEN p_cv_url IS NOT NULL THEN now() ELSE NULL END,
    true, false, 'registered'
  )
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO v_candidate_id;

  IF v_candidate_id IS NULL THEN
    SELECT id INTO v_candidate_id FROM public.candidates WHERE email = clean_email;
  END IF;

  INSERT INTO public.job_applications (
    job_id, candidate_id, cover_letter, cv_url, status
  ) VALUES (
    job_record.id, v_candidate_id, NULLIF(trim(COALESCE(p_message, '')), ''),
    p_cv_url, 'submitted'
  )
  ON CONFLICT (job_id, candidate_id) DO NOTHING;

  INSERT INTO public.inquiries (
    type, name, email, phone, subject, message, interest, consent_privacy
  ) VALUES (
    'candidate', trim(p_name), clean_email, trim(p_phone),
    'Application for ' || job_record.title,
    COALESCE(NULLIF(trim(COALESCE(p_message, '')), ''),
      'Interest expressed for ' || job_record.title || '. CV: ' || COALESCE(p_cv_filename, 'None')),
    'jobs', true
  );
END;
$$;
