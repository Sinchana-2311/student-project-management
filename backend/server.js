import { env, isSupabaseConfigured } from './src/config/env.js';
import { createBackendApp } from './src/app.js';

const PORT = Number(process.env.PORT) || 5000;
const app = createBackendApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `Student Project Management API listening on http://localhost:${PORT} (mode: ${
      isSupabaseConfigured ? 'Supabase' : 'Local SQLite Preview'
    })`
  );
});
