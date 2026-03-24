import { Platform } from 'react-native';

export interface PendingTransaction {
  id: string;
  sessionId: string;
  playerId: string;
  type: 'BUYIN' | 'ADDON' | 'CASHOUT';
  amount: number;
  notes: string | null;
  idempotencyKey: string;
  createdAt: string;
  synced: 0 | 1;
}

// expo-sqlite is native-only — stub out for web
const isNative = Platform.OS !== 'web';

let dbPromise: Promise<any> | null = null;

async function getDb() {
  if (!isNative) return null;
  if (!dbPromise) {
    const SQLite = await import('expo-sqlite');
    dbPromise = SQLite.openDatabaseAsync('dealer.db').then(async (db: any) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS pending_transactions (
          id TEXT PRIMARY KEY,
          sessionId TEXT NOT NULL,
          playerId TEXT NOT NULL,
          type TEXT NOT NULL,
          amount REAL NOT NULL,
          notes TEXT,
          idempotencyKey TEXT UNIQUE NOT NULL,
          createdAt TEXT NOT NULL,
          synced INTEGER DEFAULT 0
        );
      `);
      return db;
    });
  }
  return dbPromise;
}

export async function savePending(tx: Omit<PendingTransaction, 'synced'>) {
  const db = await getDb();
  if (!db) return; // no-op on web
  await db.runAsync(
    `INSERT OR IGNORE INTO pending_transactions
     (id, sessionId, playerId, type, amount, notes, idempotencyKey, createdAt, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [tx.id, tx.sessionId, tx.playerId, tx.type, tx.amount, tx.notes, tx.idempotencyKey, tx.createdAt],
  );
}

export async function getPending(): Promise<PendingTransaction[]> {
  const db = await getDb();
  if (!db) return []; // return empty on web
  return db.getAllAsync(
    `SELECT * FROM pending_transactions WHERE synced = 0 ORDER BY createdAt ASC`,
  ) as Promise<PendingTransaction[]>;
}

export async function markSynced(id: string) {
  const db = await getDb();
  if (!db) return;
  await db.runAsync(`UPDATE pending_transactions SET synced = 1 WHERE id = ?`, [id]);
}
