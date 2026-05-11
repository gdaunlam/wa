import { Database, open } from "sqlite";
import { Adapter } from "./Adapter";
import sqlite3 from "sqlite3";
import fs from "fs/promises";
import path from "path";

type SQLiteAdapterConstructorProps = {
  databasePath?: string;
};

const SINGLE_SESSION_ID = "single-session";

export class SQLiteAdapter implements Adapter {
  private database: Database<sqlite3.Database, sqlite3.Statement> | null = null;
  private databasePath: string;

  constructor(props?: SQLiteAdapterConstructorProps) {
    this.databasePath = props?.databasePath || "./wa_credentials/database.db";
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
            category TEXT,
            value TEXT,
            PRIMARY KEY (id, session_id)
            )
        `);
    }
  }

  async readData(key: string): Promise<string | null> {
    await this.init();
    if (!this.database) return null;

    const row = await this.database.get(
      `SELECT value FROM auth_store WHERE id = ? AND session_id = ?`,
      key,
      SINGLE_SESSION_ID
    );
    return row ? row.value : null;
  }

  async writeData(key: string, category: string, data: string): Promise<void> {
    await this.init();
    if (!this.database) return;

    await this.database.run(
      `
      INSERT OR REPLACE INTO auth_store (id, session_id, category, value)
      VALUES (?, ?, ?, ?)
      `,
      key,
      SINGLE_SESSION_ID,
      category,
      data
    );
  }

  async deleteData(key: string): Promise<void> {
    await this.init();
    if (!this.database) return;

    await this.database.run(
      `DELETE FROM auth_store WHERE id = ? AND session_id = ?`,
      key,
      SINGLE_SESSION_ID
    );
  }

  async clearData(): Promise<void> {
    await this.init();
    if (!this.database) return;

    await this.database.run(
      `DELETE FROM auth_store WHERE session_id = ?`,
      SINGLE_SESSION_ID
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
}