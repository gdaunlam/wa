import { WAMessage } from "baileys";
import { AuthenticationState } from "baileys";

export interface MessageReceived extends WAMessage {
  saveImage: (path: string) => Promise<void>;
  saveVideo: (path: string) => Promise<void>;
  saveAudio: (path: string) => Promise<void>;
  saveDocument: (path: string) => Promise<void>;
}

export interface MessageUpdated {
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

export abstract class LegacyStore {
  abstract state: AuthenticationState;
  abstract deleteCreds(): Promise<void>;
}