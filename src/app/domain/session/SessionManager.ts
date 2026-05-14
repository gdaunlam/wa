import makeWASocket, {
  Browsers,
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  proto,
} from "baileys";
import type { AuthenticationCreds, AuthenticationState, BaileysEventMap, WAMessage, WASocket } from "baileys";
import pino from "pino";
import QRCode from "qrcode";

import {
  SessionManagerCallbacks,
  StartSessionQRParams,
  StartSessionWithPairingCodeParams,
} from "./Types";
import { SQLiteAdapter } from "./SqliteAdapter";
import { Saver } from "../save/Saver";

export class SessionManager {
  private sock: WASocket | null = null;
  private callbacks: SessionManagerCallbacks = {};
  private options: StartSessionQRParams | StartSessionWithPairingCodeParams = {};
  private authCreds: AuthenticationCreds = initAuthCreds();
  
  constructor(private adapter: SQLiteAdapter, private saver?: Saver) { }

  private async getAuthenticationState(): Promise<AuthenticationState> {
    const credsData = await this.adapter.read("credentials");
    this.authCreds = credsData ? JSON.parse(credsData, BufferJSON.reviver) : initAuthCreds();

    return {
      creds: this.authCreds,
      keys: {
        get: async (category: string, ids: string[]) => {
          const data: { [_: string]: any } = {};
          for (const id of ids) {
            const str = await this.adapter.read(`${category}-${id}`);
            let value = str ? JSON.parse(str, BufferJSON.reviver) : undefined;
            if (category === "app-state-sync-key" && value) {
              value = proto.Message.AppStateSyncKeyData.fromObject(value);
            }
            data[id] = value;
          }
          return data;
        },
        set: async (data: any) => {
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category]?.[id];
              if (value) {
                const parsedValue = JSON.stringify(value, BufferJSON.replacer);
                await this.adapter.write(`${category}-${id}`, parsedValue);
              } else {
                await this.adapter.delete(`${category}-${id}`);
              }
            }
          }
        },
      }
    };
  }

  setOptions(options: StartSessionQRParams | StartSessionWithPairingCodeParams) {
    this.options = options;
  }

  setCallbacks(callbacks: SessionManagerCallbacks) {
    this.callbacks = callbacks;
  }

  async start(): Promise<void> {
    this.sock = makeWASocket({
      version: (await fetchLatestBaileysVersion()).version,
      auth: await this.getAuthenticationState(),
      logger: pino({ level: "silent" }),
      markOnlineOnConnect: false,
      browser: Browsers.ubuntu("Chrome"),
      patchMessageBeforeSending: (msg) => {
        if (msg.buttonsMessage || msg.listMessage) {
          return {
            viewOnceMessage: {
              message: {
                messageContextInfo: {
                  deviceListMetadataVersion: 2,
                  deviceListMetadata: {}
                },
                ...msg,
              },
            },
          };
        }
        return msg;
      },
    });

    this.sock.ev.process(async (events: any) => {
      await this.processEvents()(events);
    });
  }

  async logout(): Promise<void> {
    if (!this.sock) throw new Error(`Socket not found`);
    try {
      await this.sock.logout();
    } catch (error) {
      console.error("Error at logout: ", error);
    }
    try {
      await this.adapter.clear();
    } catch (error) {
      console.error("Error at clear data: ", error);
    }
  }

  private async end(): Promise<void> {
    if (!this.sock) return;
    const sock = this.sock;
    this.sock = null;
    try {
      sock.end(undefined);
    } catch (error) {
      console.error("Error ending socket:", error);
    }
  }

  getSocket(): WASocket {
    if (!this.sock) throw new Error(`Socket not found`);
    return this.sock;
  }

  private processEvents(): (events: Partial<BaileysEventMap>) => void | Promise<void> {
    return async (events: Partial<BaileysEventMap>) => {
      if (events["connection.update"]) {
        console.log("connection.update called");
        await this.handleConectionUpdate(events["connection.update"]);
      }
      if (events["creds.update"]) {
        console.log("creds.update called");
        Object.assign(this.authCreds, events["creds.update"]);
        const data = JSON.stringify(this.authCreds, BufferJSON.replacer);
        await this.adapter.write("credentials", data);
      }
      if (events["messages.update"]) {
        console.log("messages.update called");
        this.handleMessageUpdated(events["messages.update"]);
      }
      if (events["messages.upsert"]) {
        console.log("messages.upsert called");
        this.handleMessageReceived(events["messages.upsert"]);
      }
      if (!["connection.update", "creds.update", "messages.update", "messages.upsert"].some(key => Object.keys(events).includes(key))) {
        console.log("unknown event called", Object.keys(events));
      }
    };
  }

  private async handleConectionUpdate(events: BaileysEventMap["connection.update"]) {
    const { connection, qr, lastDisconnect } = events;

    if (qr) {
      this.callbacks.onQRUpdated?.(qr);
      if ('printQR' in this.options && this.options.printQR) {
        QRCode.toString(
          qr,
          { type: "terminal", small: true },
          (_, qrcode) => {
            console.log(qrcode);
          }
        );
      }
    }

    if (!this.sock?.authState.creds.registered &&
      (connection === "connecting" || !!qr) &&
      "phoneNumber" in this.options) {
      try {
        const code = await this.sock!.requestPairingCode(this.options.phoneNumber);
        this.callbacks.onPairingCode?.(code);
      } catch (error) {
        console.log("Error Requesting Pairing Code: ", error);
      }
    }

    if (connection === "connecting") {
      this.callbacks.onConnecting?.();
    }

    if (connection === "close") {
      const error = lastDisconnect?.error;
      const errorIsBoom = error && typeof error === 'object' && 'output' in error;
      const statusCode = errorIsBoom ? error.output?.statusCode : undefined;

      if (statusCode === DisconnectReason.loggedOut) {
        console.log("Session logged out. Destroying credentials.");
        await this.logout();
        this.callbacks.onDisconnected?.();
      } else {
        console.log(`Connection closed (code: ${statusCode}). Auto-reconnecting...`);
      }
      await this.end();
      await this.start();
    }

    if (connection === "open") {
      this.callbacks.onConnected?.();
    }
  }

  private handleMessageUpdated(events: Partial<BaileysEventMap>["messages.update"]) {
    const msg = events?.[0];
    if (!msg) return;
    this.callbacks.onMessageUpdated?.(msg);
  }

  private handleMessageReceived(events: Partial<BaileysEventMap>["messages.upsert"]) {
    const msg = events?.messages?.[0] as unknown as WAMessage;
    if (msg?.message?.protocolMessage) return;
    if (this.saver) this.saver.save(msg)
    this.callbacks.onMessageReceived?.(msg);
  }
}