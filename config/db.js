import dotenv from 'dotenv';
import mongoose from 'mongoose';

const RETRY_DELAY_MS = 5000;

// Load .env into process.env and return the settings the server needs.
export function loadConfig() {
  dotenv.config();

  return {
    port: process.env.PORT ?? 4000,
  };
}

// Connect to MongoDB using MONGODB_URI. Call loadConfig() first so .env is loaded.
export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error('MongoDB connection failed: MONGODB_URI is not set in .env');
    return;
  }

  try {
    // Give up after 10 seconds instead of the default 30
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log(`MongoDB connected: database "${mongoose.connection.name}"`);
  } catch (err) {
    console.error(`MongoDB connection failed: ${err.message}`);
    // Mongoose doesn't retry a failed first connection, so try again ourselves
    console.error(`Trying again in ${RETRY_DELAY_MS / 1000} seconds`);
    setTimeout(connectDB, RETRY_DELAY_MS);
  }
}
