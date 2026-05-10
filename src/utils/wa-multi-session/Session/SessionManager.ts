import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  proto,
} from "baileys";
import type { AuthenticationCreds, SignalDataTypeMap, WASocket } from "baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import QRCode from "qrcode";
import mime from "mime";

import { Adapter } from "../Adapter/Adapter";
import { CALLBACK_KEY, Messages } from "../Defaults";
import { WhatsappError } from "../Error";
import { Store, Session } from "./Session";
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
import { phoneToJid } from "../Utils/phone-to-jid";
import {
  MessageReceived,
  MessageUpdated,
  StartSessionParams,
  StartSessionWithPairingCodeParams,
} from "../Types";
import { GetProfileInfoProps } from "../Types/profile";

export interface SessionManagerCallbacks {
  onConnecting?: (sessionId: string) => any;
  onConnected?: (sessionId: string) => any;
  onDisconnected?: (sessionId: string) => any;
  onPairingCode?: (sessionId: string, code: string) => void;
  onMessageUpdated?: (data: MessageUpdated) => any;
  onMessageReceived?: (msg: MessageReceived) => any;
}

export class SessionManager {
  private sessions = new Map<string, Session>();
  private callbacks = new Map<string, Function>();
  private retryCount = new Map<string, number>();
  private reconnecting = new Set<string>();
  private unsubscribers = new Map<string, () => void>();

  constructor(
    private adapter: Adapter,
    callbacks: SessionManagerCallbacks,
    private autoLoad: boolean = true
  ) {
    this.applyCallbacks(callbacks);
    if (this.autoLoad) {
      this.load();
    }
  }

  private applyCallbacks(callbacks: SessionManagerCallbacks) {
    if (callbacks.onConnecting) {
      this.callbacks.set(CALLBACK_KEY.ON_CONNECTING, callbacks.onConnecting);
    }
    if (callbacks.onConnected) {
      this.callbacks.set(CALLBACK_KEY.ON_CONNECTED, callbacks.onConnected);
    }
    if (callbacks.onDisconnected) {
      this.callbacks.set(CALLBACK_KEY.ON_DISCONNECTED, callbacks.onDisconnected);
    }
    if (callbacks.onPairingCode) {
      this.callbacks.set(CALLBACK_KEY.ON_PAIRING_CODE, callbacks.onPairingCode);
    }
    if (callbacks.onMessageUpdated) {
      this.callbacks.set(
        CALLBACK_KEY.ON_MESSAGE_UPDATED,
        callbacks.onMessageUpdated
      );
    }
    if (callbacks.onMessageReceived) {
      this.callbacks.set(
        CALLBACK_KEY.ON_MESSAGE_RECEIVED,
        callbacks.onMessageReceived
      );
    }
  }

  private getStore = async (sessionId: string): Promise<Store> => {
    const creds: AuthenticationCreds =
      stringToJsonBufferParser(
        await this.adapter.readData(sessionId, "creds")
      ) || initAuthCreds();

    return {
      state: {
        creds: creds,
        keys: {
          get: async (type: string, ids: string[]) => {
            const data: { [_: string]: any } = {};
            for (const id of ids) {
              let value = stringToJsonBufferParser(
                await this.adapter.readData(sessionId, `${type}-${id}`)
              );
              if (type === "app-state-sync-key" && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            }
            return data;
          },
          set: async (data: any) => {
            for (const category in data) {
              for (const id in data[category as keyof SignalDataTypeMap]) {
                const value = data[category as keyof SignalDataTypeMap]![id];
                if (value) {
                  await this.adapter.writeData(
                    sessionId,
                    `${category}-${id}`,
                    category,
                    jsonBufferToStringParser(value)
                  );
                } else {
                  await this.adapter.deleteData(sessionId, `${category}-${id}`);
                }
              }
            }
          },
        },
      },
      saveCreds: async () => {
        await this.adapter.writeData(
          sessionId,
          "creds",
          "credentials",
          jsonBufferToStringParser(creds)
        );
      },
      clearCreds: async () => {
        await this.adapter.clearData(sessionId);
      },
    };
  };

  async getSessionsIds(): Promise<string[]> {
    return Array.from(this.sessions.keys());
  }

  async getSessionById(sessionId: string): Promise<Session | undefined> {
    return this.sessions.get(sessionId);
  }

  async getSessionByIdReadyOrThrow(sessionId: string): Promise<Session> {
    const session = await this.getSessionById(sessionId);
    if (!session) throw new WhatsappError(Messages.sessionNotFound(sessionId));
    if (session.status !== "connected")
      throw new WhatsappError(Messages.sessionNotReady(sessionId));
    return session;
  }

  private async isSessionExistAndRunning(sessionId: string): Promise<boolean> {
    return (await this.getSessionById(sessionId)) != null;
  }

  async deleteSession(sessionId: string) {
    const session = await this.getSessionById(sessionId);
    try {
      await session?.sock.logout().catch(() => {});
      await session?.store.clearCreds().catch(() => {});
    } catch (error) {}
    session?.sock.end(undefined);
    this.sessions.delete(sessionId);
    this.retryCount.delete(sessionId);
    this.reconnecting.delete(sessionId);
    const unsub = this.unsubscribers.get(sessionId);
    if (unsub) { unsub(); this.unsubscribers.delete(sessionId); }
  }

  async load() {
    try {
      const sessionIds = (await this.adapter.listSessions?.()) || [];
      for (const sessionId of sessionIds) {
        if (await this.isSessionExistAndRunning(sessionId)) {
          continue;
        }
        await this.startSession(sessionId);
      }
    } catch (error) {
      console.error("Failed to load sessions from adapter: " + error);
    }
  }

  private getLogger(): pino.Logger {
    return pino({ level: "silent" });
  }

async startSession(
    sessionId: string,
    options: StartSessionParams = { printQR: true }
  ): Promise<WASocket> {
    const existing = await this.getSessionById(sessionId);
    if (existing) {
      if (existing.status === "connected") {
        throw new WhatsappError(Messages.sessionAlreadyExist(sessionId));
      }
      return existing.sock;
    }

    const { version } = await fetchLatestBaileysVersion();
    const startSocket = async () => {
      const store = await this.getStore(sessionId);
      const sock: WASocket = makeWASocket({
        version,
        auth: store.state,
        logger: this.getLogger(),
        markOnlineOnConnect: false,
        browser: Browsers.ubuntu("Chrome"),
      });
      this.sessions.set(sessionId, {
        sock: sock,
        store: store,
        status: "connecting",
      });

      const unsub = sock.ev.process(
        this._processEvents(sessionId, sock, store, options)
      );
      this.unsubscribers.set(sessionId, unsub);
      return sock;
    };

    try {
      return await startSocket();
    } catch (error) {
      console.error("!! => session error");
    }
  }

  async startSessionWithPairingCode(
    sessionId: string,
    options: StartSessionWithPairingCodeParams
  ): Promise<WASocket> {
    console.warn(
      "startSessionWithPairingCode is currently in beta testing. Please report any issues."
    );
    if (await this.isSessionExistAndRunning(sessionId))
      throw new WhatsappError(Messages.sessionAlreadyExist(sessionId));

    const { version } = await fetchLatestBaileysVersion();
    const startSocket = async () => {
      let isPairingCodeRequested = false;
      const store = await this.getStore(sessionId);
      const sock: WASocket = makeWASocket({
        version,
        auth: store.state,
        logger: this.getLogger(),
        markOnlineOnConnect: false,
        browser: Browsers.ubuntu("Chrome"),
      });
      this.sessions.set(sessionId, {
        sock: sock,
        store: store,
        status: "connecting",
      });

      const unsub = sock.ev.process(
        this._processEventsWithPairing(sessionId, sock, store, isPairingCodeRequested, options)
      );
      this.unsubscribers.set(sessionId, unsub);
      return sock;
    };

    try {
      return await startSocket();
    } catch (error) {
      console.error("!! => session error");
    }
  }

  private _processEvents(
    sessionId: string,
    sock: WASocket,
    store: Store,
    options: StartSessionParams
  ): (events: any) => Promise<void> {
    return async (events) => {
      console.log("[DEBUG] Event received:", JSON.stringify(Object.keys(events)));
      if (events["connection.update"]) {
        const update = events["connection.update"];
        console.log("[DEBUG] connection.update:", JSON.stringify(update));
        const { connection, lastDisconnect } = update;
        if (update.qr) {
          this.callbacks.get(CALLBACK_KEY.ON_QR)?.({
            sessionId,
            qr: update.qr,
          });
          options.onQRUpdated?.(update.qr);
          if (options.printQR) {
            QRCode.toString(
              update.qr,
              { type: "terminal", small: true },
              (error, qrcode) => {
                console.log(sessionId + ":");
                console.log(qrcode);
              }
            );
          }
        }
        if (connection == "connecting") {
          this.callbacks.get(CALLBACK_KEY.ON_CONNECTING)?.(sessionId);
          options.onConnecting?.();
          const session = this.sessions.get(sessionId);
          if (session) session.status = "connecting";
        }
        if (connection === "close") {
          const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
          const isConflict = lastDisconnect?.error?.data?.tag === "conflict";
          const isDeviceRemoved = lastDisconnect?.error?.data?.attrs?.type === "device_removed";
          let retryAttempt = this.retryCount.get(sessionId) ?? 0;
          let shouldRetry = false;
          if (code != DisconnectReason.loggedOut && retryAttempt < 10) {
            shouldRetry = true;
          }
          if (shouldRetry) {
            if (this.reconnecting.has(sessionId)) {
              return;
            }
            this.reconnecting.add(sessionId);
            retryAttempt++;
            this.retryCount.set(sessionId, retryAttempt);
            const oldSock = this.sessions.get(sessionId)?.sock;
            oldSock?.end(undefined);
            const oldUnsub = this.unsubscribers.get(sessionId);
            if (oldUnsub) { oldUnsub(); this.unsubscribers.delete(sessionId); }
            if (isConflict && isDeviceRemoved) {
              console.log("[DEBUG] Device conflict - clearing local credentials");
              await this.adapter.clearData(sessionId);
            }
            this.sessions.delete(sessionId);
            this.startSession(sessionId, options);
          } else {
            const session = this.sessions.get(sessionId);
            if (session) session.status = "disconnected";
            this.retryCount.delete(sessionId);
            this.reconnecting.delete(sessionId);
            this.deleteSession(sessionId);
            this.callbacks.get(CALLBACK_KEY.ON_DISCONNECTED)?.(sessionId);
            options.onDisconnected?.();
          }
        }
        if (update.isNewLogin) {
          console.log("[DEBUG] New login detected for", sessionId);
          const session = this.sessions.get(sessionId);
          if (session) session.status = "connected";
          this.retryCount.delete(sessionId);
          this.reconnecting.delete(sessionId);
          this.callbacks.get(CALLBACK_KEY.ON_CONNECTED)?.(sessionId);
          options.onConnected?.();
        }
        if (connection == "open") {
          this.retryCount.delete(sessionId);
          this.reconnecting.delete(sessionId);
          this.callbacks.get(CALLBACK_KEY.ON_CONNECTED)?.(sessionId);
          const session = this.sessions.get(sessionId);
          if (session) session.status = "connected";
          options.onConnected?.();
        }
      }
      if (events["creds.update"]) {
        await store.saveCreds();
      }
      if (events["messages.update"]) {
        const msg = events["messages.update"][0];
        const data: MessageUpdated = {
          sessionId: sessionId,
          messageStatus: parseMessageStatusCodeToReadable(
            msg.update.status!
          ),
          ...msg,
        };
        this.callbacks.get(CALLBACK_KEY.ON_MESSAGE_UPDATED)?.(data);
        options.onMessageUpdated?.(data);
      }
      if (events["messages.upsert"]) {
        const msg = events["messages.upsert"]
          .messages?.[0] as unknown as MessageReceived;
        if (msg?.message?.protocolMessage) {
          return;
        }
        msg.sessionId = sessionId;
        msg.saveImage = (path) => saveImageHandler(msg, path);
        msg.saveVideo = (path) => saveVideoHandler(msg, path);
        msg.saveDocument = (path) => saveDocumentHandler(msg, path);
        msg.saveAudio = (path) => saveAudioHandler(msg, path);
        this.callbacks.get(CALLBACK_KEY.ON_MESSAGE_RECEIVED)?.({
          ...msg,
        });
        options.onMessageReceived?.(msg);
      }
    };
  }

  private _processEventsWithPairing(
    sessionId: string,
    sock: WASocket,
    store: Store,
    isPairingCodeRequested: boolean,
    options: StartSessionWithPairingCodeParams
  ): (events: any) => Promise<void> {
    return async (events) => {
      console.log("[DEBUG] Event received:", JSON.stringify(Object.keys(events)));
      if (events["connection.update"]) {
        const update = events["connection.update"];
        console.log("[DEBUG] connection.update:", JSON.stringify(update));
        const { connection, lastDisconnect } = update;
        if (update.qr) {
          this.callbacks.get(CALLBACK_KEY.ON_QR)?.({
            sessionId,
            qr: update.qr,
          });
        }

        if (
          !sock.authState.creds.registered &&
          (connection === "connecting" || !!update.qr) &&
          !isPairingCodeRequested
        ) {
          isPairingCodeRequested = true;
          await createDelay(2000);
          try {
            const code = await sock.requestPairingCode(options.phoneNumber);
            this.callbacks.get(CALLBACK_KEY.ON_PAIRING_CODE)?.(
              sessionId,
              code
            );
            options.onPairingCode?.(code);
          } catch (error) {
            console.log("Error Requesting Pairing Code", error);
            isPairingCodeRequested = false;
          }
        }

        if (connection == "connecting") {
          this.callbacks.get(CALLBACK_KEY.ON_CONNECTING)?.(sessionId);
          options.onConnecting?.();
          const session = this.sessions.get(sessionId);
          if (session) session.status = "connecting";
        }
        if (connection === "close") {
          const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
          let retryAttempt = this.retryCount.get(sessionId) ?? 0;
          let shouldRetry = false;
          if (code != DisconnectReason.loggedOut && retryAttempt < 10) {
            shouldRetry = true;
          }
          if (shouldRetry) {
            if (this.reconnecting.has(sessionId)) {
              return;
            }
            this.reconnecting.add(sessionId);
            retryAttempt++;
            this.retryCount.set(sessionId, retryAttempt);
            const oldSock = this.sessions.get(sessionId)?.sock;
            oldSock?.end(undefined);
            const oldUnsub = this.unsubscribers.get(sessionId);
            if (oldUnsub) { oldUnsub(); this.unsubscribers.delete(sessionId); }
            this.startSessionWithPairingCode(sessionId, options);
          } else {
            const session = this.sessions.get(sessionId);
            if (session) session.status = "disconnected";
            this.retryCount.delete(sessionId);
            this.reconnecting.delete(sessionId);
            this.deleteSession(sessionId);
            this.callbacks.get(CALLBACK_KEY.ON_DISCONNECTED)?.(sessionId);
            options.onDisconnected?.();
          }
        }
        if (update.isNewLogin) {
          console.log("[DEBUG] New login detected for", sessionId);
          const session = this.sessions.get(sessionId);
          if (session) session.status = "connected";
          this.retryCount.delete(sessionId);
          this.reconnecting.delete(sessionId);
          this.callbacks.get(CALLBACK_KEY.ON_CONNECTED)?.(sessionId);
          options.onConnected?.();
        }
        if (connection == "open") {
          this.retryCount.delete(sessionId);
          this.reconnecting.delete(sessionId);
          this.callbacks.get(CALLBACK_KEY.ON_CONNECTED)?.(sessionId);
          const session = this.sessions.get(sessionId);
          if (session) session.status = "connected";
          options.onConnected?.();
        }
      }
      if (events["creds.update"]) {
        await store.saveCreds();
      }
      if (events["messages.update"]) {
        const msg = events["messages.update"][0];
        const data: MessageUpdated = {
          sessionId: sessionId,
          messageStatus: parseMessageStatusCodeToReadable(
            msg.update.status!
          ),
          ...msg,
        };
        this.callbacks.get(CALLBACK_KEY.ON_MESSAGE_UPDATED)?.(data);
        options.onMessageUpdated?.(data);
      }
      if (events["messages.upsert"]) {
        const msg = events["messages.upsert"]
          .messages?.[0] as unknown as MessageReceived;
        if (msg?.message?.protocolMessage) {
          return;
        }
        msg.sessionId = sessionId;
        msg.saveImage = (path) => saveImageHandler(msg, path);
        msg.saveVideo = (path) => saveVideoHandler(msg, path);
        msg.saveDocument = (path) => saveDocumentHandler(msg, path);
        msg.saveAudio = (path) => saveAudioHandler(msg, path);
        this.callbacks.get(CALLBACK_KEY.ON_MESSAGE_RECEIVED)?.({
          ...msg,
        });
        options.onMessageReceived?.(msg);
      }
    };
  }
}