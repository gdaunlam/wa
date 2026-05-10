export abstract class Adapter {
  abstract writeData(
    _sessionId: string,
    _key: string,
    _category: string,
    _data: string
  ): Promise<void>;

  /**
   * Read specific data related to a session ID.
   */
  abstract readData(_sessionId: string, _key: string): Promise<string | null>;

  /**
   * Delete specific data related to a session ID.
   */
  abstract deleteData(_sessionId: string, _key: string): Promise<void>;

  /**
   * Clear all data related to a session ID. Triggered when a session is deleted or logout.
   */
  abstract clearData(_sessionId: string): Promise<void>;

  /**
   * List all existing session IDs, will be used when loading existing sessions.
   * if not implemented, loading existing sessions will be skipped
   */
  abstract listSessions?(_sessionId?: string): Promise<string[]>;
}
