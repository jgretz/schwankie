// Must run before any module with module-level parseEnv() calls.
process.env.API_KEY = 'test-key';

// Snapshot the real `@domain` before any test file mocks it (see real-domain.ts).
await import('./real-domain');
