export abstract class Adapter {
  abstract writeData(
    _key: string,
    _category: string,
    _data: string
  ): Promise<void>;

  abstract readData(_key: string): Promise<string | null>;

  abstract deleteData(_key: string): Promise<void>;

  abstract clearData(): Promise<void>;

  abstract listSessions?(): Promise<string[]>;
}