DROP POLICY IF EXISTS "Allow public read access to questions" ON public.questions;

REVOKE SELECT ON public.questions FROM anon, authenticated;

COMMENT ON TABLE public.questions IS 'Trivia bank: direct client reads are disabled; fetch-trivia serves limited rounds using the service role.';