import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { selectFreshRound } from './selection.ts';

const BodySchema = z.object({
  difficulty: z.enum(['easy', 'medium', 'hard']),
  count: z.number().int().min(1).max(30),
  excludeIds: z.array(z.string().uuid()).max(300).default([]),
  seenIds: z.array(z.string().uuid()).max(3000).default([]),
});

const BankQuestionSchema = z.object({
  id: z.string().uuid(),
  category: z.string(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  text: z.string(),
  choices: z.array(z.string()).length(4),
  correct_index: z.number().int().min(0).max(3),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_request' }, 400);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) {
    console.error('fetch-trivia: backend configuration is unavailable');
    return json({ error: 'questions_unavailable' }, 500);
  }

  try {
    const supabase = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await supabase
      .from('questions')
      .select('id, category, difficulty, text, choices, correct_index')
      .eq('difficulty', parsed.data.difficulty);
    if (error) throw error;

    const bank = z.array(BankQuestionSchema).parse(data ?? []);
    const questions = selectFreshRound(
      bank,
      parsed.data.count,
      parsed.data.excludeIds,
      parsed.data.seenIds,
    );
    return json({ questions });
  } catch (error) {
    console.error('fetch-trivia: unable to select a round', error instanceof Error ? error.message : 'unknown error');
    return json({ error: 'questions_unavailable' }, 500);
  }
});
