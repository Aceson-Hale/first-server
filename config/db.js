import dotenv from 'dotenv';

// Load .env into process.env and return the settings the server needs.
export function loadConfig() {
  dotenv.config();

  return {
    port: process.env.PORT ?? 4000,
  };
}
