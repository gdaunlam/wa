import { WAMessage } from "baileys";

export interface MessageReceived extends WAMessage {
  saveImage: (path: string) => Promise<void>;
  saveVideo: (path: string) => Promise<void>;
  saveAudio: (path: string) => Promise<void>;
  saveDocument: (path: string) => Promise<void>;
}

export interface MessageUpdated {
  messageStatus: "error" | "pending" | "server" | "delivered" | "read" | "played";
}

export interface StartSessionQRParams {
  printQR?: boolean;
}

export interface StartSessionWithPairingCodeParams {
  phoneNumber: string;
  onPairingCode?: (code: string) => void;
}

export interface SessionManagerCallbacks {
  onQRUpdated?: (qr: string) => void;
  onConnecting?: () => any;
  onConnected?: () => any;
  onDisconnected?: () => any;
  onPairingCode?: (code: string) => void;
  onMessageUpdated?: (message: MessageUpdated) => any;
  onMessageReceived?: (message: MessageReceived) => any;
}

export type ConnectionStatus = "disconnected" | "connecting" | "connected";
