import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED_CATEGORIES = new Set([
  'Health',
  'Family',
  'Studies',
  'Work and Career',
  'Relationships',
  'Spiritual Growth',
  'Personal Struggles',
  'Others',
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const BURST_WINDOW_MS = 10 * 60 * 1000;
const BURST_MAX_REQUESTS = 8;
const isolateBuckets = new Map<string, number[]>();

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function sanitizeText(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/\t+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sanitizeSingleLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

async function hashIp(ip: string): Promise<string> {
  const bytes = new TextEncoder().encode(ip);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function checkIsolateBurstLimit(ipHash: string): boolean {
  const now = Date.now();
  const timestamps = (isolateBuckets.get(ipHash) ?? []).filter(
    (ts) => now - ts <= BURST_WINDOW_MS,
  );
  if (timestamps.length >= BURST_MAX_REQUESTS) {
    isolateBuckets.set(ipHash, timestamps);
    return false;
  }
  timestamps.push(now);
  isolateBuckets.set(ipHash, timestamps);
  return true;
}

async function verifyTurnstile(token: string | undefined, secret: string): Promise<boolean> {
  if (!token || token.trim().length === 0) {
    return false;
  }
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);

  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form,
  });
  if (!response.ok) {
    return false;
  }
  const outcome = (await response.json()) as { success?: boolean };
  return outcome.success === true;
}

interface SubmitPrayerPayload {
  isAnonymous?: boolean;
  displayName?: string;
  category?: string;
  content?: string;
  website?: string;
  deviceId?: string;
  turnstileToken?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Authentication required.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Server configuration error.' }, 500);
  }

  let body: SubmitPrayerPayload;
  try {
    body = (await req.json()) as SubmitPrayerPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  // Silent honeypot check
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return jsonResponse({ error: 'Unable to process submission.' }, 400);
  }

  // Optional Cloudflare Turnstile bot protection when TURNSTILE_SECRET_KEY is configured
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (turnstileSecret) {
    const validHuman = await verifyTurnstile(body.turnstileToken, turnstileSecret);
    if (!validHuman) {
      return jsonResponse({ error: 'Please complete the spam verification and try again.' }, 400);
    }
  }

  // Best-effort per-isolate hashed-IP burst check (never stores or logs raw IP)
  const rawIp =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('cf-connecting-ip') ??
    'unknown';
  const ipHash = await hashIp(rawIp);
  if (!checkIsolateBurstLimit(ipHash)) {
    return jsonResponse(
      { error: 'RATE_LIMIT_EXCEEDED: Too many requests from this network. Please wait a few minutes.' },
      429,
    );
  }

  const isAnonymous = Boolean(body.isAnonymous);
  const category = typeof body.category === 'string' ? body.category : '';
  if (!ALLOWED_CATEGORIES.has(category)) {
    return jsonResponse({ error: 'Please choose a valid prayer category.' }, 400);
  }

  const content = typeof body.content === 'string' ? sanitizeText(body.content) : '';
  if (content.length < 10 || content.length > 1000) {
    return jsonResponse(
      { error: 'Prayer requests must be between 10 and 1000 characters.' },
      400,
    );
  }

  const urlMatches = content.match(/(https?:\/\/|www\.)/gi) ?? [];
  if (urlMatches.length > 2) {
    return jsonResponse(
      { error: 'SPAM_BLOCKED: Prayer requests cannot contain multiple web links.' },
      400,
    );
  }

  const cleanedName = isAnonymous
    ? null
    : sanitizeSingleLine(typeof body.displayName === 'string' ? body.displayName : '');
  if (!isAnonymous && (!cleanedName || cleanedName.length < 2 || cleanedName.length > 60)) {
    return jsonResponse(
      { error: 'Please provide a name or nickname (2–60 characters), or share anonymously.' },
      400,
    );
  }

  // User-scoped client forwards caller JWT so RLS and Postgres triggers always apply.
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.id) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401);
  }

  const cleanedDeviceId =
    typeof body.deviceId === 'string' && body.deviceId.trim().length > 0
      ? body.deviceId.trim().slice(0, 128)
      : null;

  const { data, error } = await userClient
    .from('prayer_requests')
    .insert({
      display_name: cleanedName,
      is_anonymous: isAnonymous,
      content,
      category,
      status: 'active',
      author_id: userData.user.id,
      device_id: cleanedDeviceId,
    })
    .select('id, display_name, is_anonymous, content, category, status, answered_at, praise_note, created_at, updated_at')
    .single();

  if (error) {
    const isRateOrLimit =
      error.message.includes('RATE_LIMIT_EXCEEDED') ||
      error.message.includes('ACTIVE_LIMIT_EXCEEDED') ||
      error.message.includes('WALL_CAPACITY_REACHED') ||
      error.message.includes('DUPLICATE_PRAYER') ||
      error.message.includes('SPAM_BLOCKED');
    return jsonResponse(
      { error: error.message },
      isRateOrLimit ? 429 : 400,
    );
  }

  return jsonResponse({ data }, 201);
});
