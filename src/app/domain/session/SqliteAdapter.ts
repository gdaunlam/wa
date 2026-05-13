import { Database, open } from "sqlite";
import sqlite3 from "sqlite3";
import fs from "fs/promises";
import path from "path";

type SQLiteAdapterConstructorProps = {
  databasePath?: string;
  sessionId: string;
};

export class SQLiteAdapter {
  private database: Database<sqlite3.Database, sqlite3.Statement> | null = null;
  private databasePath: string;
  private sessionId: string;

  constructor(props: SQLiteAdapterConstructorProps) {
    this.databasePath = props.databasePath || "./wa_credentials/database.db";
    this.sessionId = props.sessionId;
  }

  private async init() {
    if (!this.database) {
      await fs.mkdir(path.dirname(path.resolve(this.databasePath)), {
        recursive: true,
      });

      this.database = await open({
        filename: `${path.resolve(this.databasePath)}`,
        driver: sqlite3.Database,
      });

      await this.database.exec("PRAGMA journal_mode = WAL;");
      await this.database.exec("PRAGMA busy_timeout = 5000;");
      this.database.configure("busyTimeout", 5000);

      await this.database.exec(`
            CREATE TABLE IF NOT EXISTS auth_store (
            id TEXT,
            session_id TEXT,
            value TEXT,
            PRIMARY KEY (id, session_id)
            )
        `);
    }
  }

  async read(key: string): Promise<string | null> {
    await this.init();
    if (!this.database) return null;

    const row = await this.database.get(
      `SELECT value FROM auth_store WHERE id = ? AND session_id = ?`,
      key,
      this.sessionId
    );
    return row ? row.value : null;
  }

  async write(key: string, data: string): Promise<void> {
    await this.init();
    if (!this.database) return;

    await this.database.run(
      `
      INSERT OR REPLACE INTO auth_store (id, session_id, value)
      VALUES (?, ?, ?)
      `,
      key,
      this.sessionId,
      data
    );
  }

  async delete(key: string): Promise<void> {
    await this.init();
    if (!this.database) return;

    await this.database.run(
      `DELETE FROM auth_store WHERE id = ? AND session_id = ?`,
      key,
      this.sessionId
    );
  }

  async clear(): Promise<void> {
    await this.init();
    if (!this.database) return;

    await this.database.run(
      `DELETE FROM auth_store WHERE session_id = ?`,
      this.sessionId
    );
  }

  async listSessions(): Promise<string[]> {
    await this.init();
    if (!this.database) return [];

    const sessions = await this.database.all(
      "SELECT DISTINCT session_id FROM auth_store"
    );
    return (
      sessions as {
        session_id: string;
      }[]
    ).map((row) => row.session_id);
  }

  async close(): Promise<void> {
    if (!this.database) return;
    try {
      await this.database.exec("PRAGMA wal_checkpoint(PASSIVE);");
      await this.database.close();
    } catch (error) {
      console.error("Error closing database:", error);
    }
    this.database = null;
  }
}