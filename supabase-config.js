// ============================================================================
// STITCHORA V1 — SUPABASE CLIENT CONFIGURATION
// ============================================================================

const SUPABASE_URL = 'https://yqneksqhccrphkgrkvka.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_kjFBVhxZ6hfn2Jtte13R9Q_WHlKfMKH';

if (SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
  console.warn('⚠️ Stitchora: Please set your SUPABASE_URL and SUPABASE_ANON_KEY in js/supabase-config.js');
}

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);