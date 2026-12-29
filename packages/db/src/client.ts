import { MongoClient, type Db } from "mongodb";

/** Where the database lives. In production this is the MongoDB Atlas cluster's connection string. */
export function databaseUrl(): string | undefined {
  return process.env.MONGODB_URI || undefined;
}

export function databaseName(): string {
  return process.env.MONGODB_DB || "yapsplain";
}

// One client per process. In `next dev` modules reload on every edit, so the client is kept on
// globalThis to avoid opening a new connection pool each time.
const store = globalThis as unknown as { __yapMongo?: Promise<MongoClient> };

export function getClient(url = databaseUrl()): Promise<MongoClient> {
  if (!url) throw new Error("MONGODB_URI is not set");
  if (!store.__yapMongo) {
    const client = new MongoClient(url, {
      appName: "yapsplain",
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    store.__yapMongo = client.connect().catch((err) => {
      store.__yapMongo = undefined; // let the next request try again
      throw err;
    });
  }
  return store.__yapMongo;
}

export async function getDb(): Promise<Db> {
  return (await getClient()).db(databaseName());
}

/** Closes the shared client (scripts and tests). */
export async function closeClient(): Promise<void> {
  const pending = store.__yapMongo;
  store.__yapMongo = undefined;
  if (pending) await (await pending).close();
}
