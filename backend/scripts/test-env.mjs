// Unit tests must never read or mutate a developer's Supabase project.
// Individual provider tests install their own explicit fixtures.
import dotenv from 'dotenv';
dotenv.config();
process.env.SUPABASE_URL = '';
process.env.SUPABASE_ANON_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.GROQ_API_KEY = '';
process.env.SARVAM_API_KEY = '';
