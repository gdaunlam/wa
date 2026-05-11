import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  proto,
} from "baileys";
import type { AuthenticationCreds, WASocket } from "baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import QRCode from "qrcode";

import { Adapter } from "../Adapter/Adapter";
import { Messages } from "../Defaults";
import { WhatsappError } from "../Error";
import { Store } from "./Session";
import {
  jsonBufferToStringParser,
  stringToJsonBufferParser,
} from "../Utils/json-parser";
import { parseMessageStatusCodeToReadable } from "../Utils/message-status";
import {
  saveAudioHandler,
  saveDocumentHandler,
  saveImageHandler,
  saveVideoHandler,
} from "../Utils/save-media";
import { createDelay } from "../Utils/create-delay";
import {
  MessageReceived,
  MessageUpdated,
  StartSessionParams,
  StartSessionWithPairingCodeParams,
} from "../Types";

export interface SessionManagerCallbacks {
  onConnecting?: () => any;
  onConnected?: () => any;
  onDisconnected?: () => any;
  onPairingCode?: (code: string) => void;
  onMessageUpdated?: (data: MessageUpdated) => any;
  onMessageReceived?: (msg: MessageReceived) => any;
}

export type ConnectionStatus = "disconnected" | "connecting" | "connected";

export class SessionManager {
  private sock: WASocket | null = null;
  private store: Store | null = null;
  private _status: ConnectionStatus = "disconnected";

  get status(): ConnectionStatus {
    return this._status;
  }

  constructor(
    private adapter: Adapter,
    private callbacks: SessionManagerCallbacks
  ) {}

  private getLogger(): pino.Logger {
    return pino({ level: "silent" });
  }

  private async getStore(): Promise<Store> {
    const credsData = await this.adapter.readData("creds") || "";
    const creds: AuthenticationCreds = stringToJsonBufferParser(credsData) || initAuthCreds();

    return {
      state: {
        creds: creds,
        keys: {
          get: async (type: string, ids: string[]) => {
            const data: { [_: string]: any } = {};
            for (const id of ids) {
              const str = (await this.adapter.readData(`${type}-${id}`)) || "";
              let value = stringToJsonBufferParser(str);
              if (type === "app-state-sync-key" && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            }
            return data;
          },
          set: async (data: any) => {
            for (const category in data) {
              for (const id in data[category]) {
                const value = data[category]![id];
                const parsedValue = jsonBufferToStringParser(value) || "";
                if (value) {
                  await this.adapter.writeData(
                    `${category}-${id}`,
                    category,
                    parsedValue
                  );
                } else {
                  await this.adapter.deleteData(`${category}-${id}`);
                }
              }
            }
          },
        },
      },
      saveCreds: async () => {
        const data = jsonBufferToStringParser(creds) || "";
        await this.adapter.writeData("creds", "credentials", data);
      },
      clearCreds: async () => {
        await this.adapter.clearData();
      },
    };
  }

  async startSession(
    options: StartSessionParams = { printQR: true }
  ): Promise<WASocket> {
    if (this.sock && this._status === "connected") {
      throw new WhatsappError(Messages.sessionAlreadyExist());
    }
    if (this.sock) {
      return this.sock;
    }

    const { version } = await fetchLatestBaileysVersion();
    this.store = await this.getStore();

    this.sock = makeWASocket({
      version,
      auth: this.store.state,
      logger: this.getLogger(),
      markOnlineOnConnect: false,
      browser: Browsers.ubuntu("Chrome"),
    });

    this._status = "connecting";
    this.sock.ev.process(this.processEvents(options));

    return this.sock;
  }

  async startSessionWithPairingCode(
    options: StartSessionWithPairingCodeParams
  ): Promise<WASocket> {
    console.warn(
      "startSessionWithPairingCode is currently in beta testing. Please report any issues."
    );
    if (this.sock && this._status === "connected") {
      throw new WhatsappError(Messages.sessionAlreadyExist());
    }
    if (this.sock) {
      return this.sock;
    }

    const { version } = await fetchLatestBaileysVersion();
    let isPairingCodeRequested = false;
    this.store = await this.getStore();

    this.sock = makeWASocket({
      version,
      auth: this.store.state,
      logger: this.getLogger(),
      markOnlineOnConnect: false,
      browser: Browsers.ubuntu("Chrome"),
    });

    this._status = "connecting";

    this.sock.ev.process(async (events: any) => {
      await this.processPairingEvents(isPairingCodeRequested, options)(events);
    });

    return this.sock;
  }

  async logout(): Promise<void> {
    if (!this.sock) return;

    try {
      await this.sock.logout();
    } catch {
      // ignore
    }
    this.sock.end(undefined);
    await this.store?.clearCreds();
    this.sock = null;
    this.store = null;
    this._status = "disconnected";
  }

  getSocket(): WASocket {
    if (!this.sock || this._status !== "connected") {
      throw new WhatsappError(Messages.sessionNotReady());
    }
    return this.sock;
  }

  isConnected(): boolean {
    return this._status === "connected";
  }

  private processEvents(
    options: StartSessionParams
  ): (events: any) => Promise<void> {
    return async (events) => {
      if (events["connection.update"]) {
        const update = events["connection.update"];
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          options.onQRUpdated?.(qr);
          if (options.printQR) {
            QRCode.toString(
              qr,
              { type: "terminal", small: true },
              (_, qrcode) => {
                console.log(qrcode);
              }
            );
          }
        }

        if (connection === "connecting") {
          this._status = "connecting";
          this.callbacks.onConnecting?.();
          options.onConnecting?.();
        }

        if (connection === "close") {
          const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
          if (code === DisconnectReason.loggedOut) {
            this._status = "disconnected";
            this.callbacks.onDisconnected?.();
            options.onDisconnected?.();
            this.sock = null;
          }
        }

        if (connection === "open") {
          this._status = "connected";
          this.callbacks.onConnected?.();
          options.onConnected?.();
        }
      }

      if (events["creds.update"]) {
        await this.store?.saveCreds();
      }

      if (events["messages.update"]) {
        this.handleMessageUpdated(events["messages.update"], options);
      }

      if (events["messages.upsert"]) {
        this.handleMessageReceived(events["messages.upsert"], options);
      }
    };
  }

  private processPairingEvents(
    isPairingCodeRequested: boolean,
    options: StartSessionWithPairingCodeParams
  ): (events: any) => Promise<void> {
    return async (events) => {
      if (events["connection.update"]) {
        const update = events["connection.update"];
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          options.onQRUpdated?.(qr);
        }

        if (
          !this.sock?.authState.creds.registered &&
          (connection === "connecting" || !!qr) &&
          !isPairingCodeRequested
        ) {
          isPairingCodeRequested = true;
          await createDelay(2000);
          try {
            const code = await this.sock!.requestPairingCode(options.phoneNumber);
            this.callbacks.onPairingCode?.(code);
            options.onPairingCode?.(code);
          } catch (error) {
            console.log("Error Requesting Pairing Code", error);
          }
        }

        if (connection === "connecting") {
          this._status = "connecting";
          this.callbacks.onConnecting?.();
          options.onConnecting?.();
        }

        if (connection === "close") {
          const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
          if (code === DisconnectReason.loggedOut) {
            this._status = "disconnected";
            this.callbacks.onDisconnected?.();
            options.onDisconnected?.();
            this.sock = null;
          }
        }

        if (connection === "open") {
          this._status = "connected";
          this.callbacks.onConnected?.();
          options.onConnected?.();
        }
      }

      if (events["creds.update"]) {
        await this.store?.saveCreds();
      }

      if (events["messages.update"]) {
        this.handleMessageUpdated(events["messages.update"], options);
      }

      if (events["messages.upsert"]) {
        this.handleMessageReceived(events["messages.upsert"], options);
      }
    };
  }

  private handleMessageUpdated(events: any, options: StartSessionParams) {
    const msg = events?.[0];
    if (!msg) return;

    const data: MessageUpdated = {
      messageStatus: parseMessageStatusCodeToReadable(msg.update.status!),
      ...msg,
    };
    this.callbacks.onMessageUpdated?.(data);
    options.onMessageUpdated?.(data);
  }

  private handleMessageReceived(events: any, options: StartSessionParams) {
    const msg = events?.messages?.[0] as unknown as MessageReceived;
    if (msg?.message?.protocolMessage) return;

    msg.saveImage = (path) => saveImageHandler(msg, path);
    msg.saveVideo = (path) => saveVideoHandler(msg, path);
    msg.saveDocument = (path) => saveDocumentHandler(msg, path);
    msg.saveAudio = (path) => saveAudioHandler(msg, path);

    this.callbacks.onMessageReceived?.(msg);
    options.onMessageReceived?.(msg);
  }
}