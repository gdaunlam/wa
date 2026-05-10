import { WAMessageUpdate, WAMessage } from "baileys";
import { LegacyStore } from "./LegacyStore";

export interface MessageReceived extends WAMessage {
  sessionId: string;
  saveImage: (path: string) => Promise<void>;
  saveVideo: (path: string) => Promise<void>;
  saveAudio: (path: string) => Promise<void>;
  saveDocument: (path: string) => Promise<void>;
}

export interface MessageUpdated {
  sessionId: string;
  messageStatus: "error" | "pending" | "server" | "delivered" | "read" | "played";
}

export interface StartSessionParams {
  printQR?: boolean;
  onQRUpdated?: (qr: string) => void;
  onConnected?: () => void;
  onConnecting?: () => void;
  onDisconnected?: () => void;
  onMessageReceived?: (message: MessageReceived) => void;
  onMessageUpdated?: (message: MessageUpdated) => void;
  store?: LegacyStore;
}

export interface StartSessionWithPairingCodeParams {
  phoneNumber: string;
  onQRUpdated?: (qr: string) => void;
  onConnected?: () => void;
  onConnecting?: () => void;
  onDisconnected?: () => void;
  onPairingCode?: (code: string) => void;
  onMessageReceived?: (message: MessageReceived) => void;
  onMessageUpdated?: (message: MessageUpdated) => void;
  store?: LegacyStore;
}