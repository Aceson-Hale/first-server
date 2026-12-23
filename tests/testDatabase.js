import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// A temporary database that lives on this computer and disappears after the tests.
// This file never reads .env or MONGODB_URI, so it can't reach the real database.
const TEST_DB_NAME = 'jobs-api-test';

let memoryServer;

// Stop with an error unless we're connected to the temporary database
export function assertTestDatabase(connection = mongoose.connection) {
  const isTestDatabase =
    memoryServer !== undefined &&
    connection.host === '127.0.0.1' &&
    connection.port === memoryServer.instanceInfo?.port &&
    connection.name === TEST_DB_NAME;

  if (!isTestDatabase) {
    throw new Error('STOPPED: not connected to the test database, so no data was cleared.');
  }
}

export async function connectTestDatabase() {
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri(), { dbName: TEST_DB_NAME });
  assertTestDatabase();
}

export async function clearTestDatabase() {
  assertTestDatabase();
  for (const collection of Object.values(mongoose.connection.collections)) {
    await collection.deleteMany({});
  }
}

export async function closeTestDatabase() {
  await mongoose.disconnect();
  await memoryServer?.stop();
}
