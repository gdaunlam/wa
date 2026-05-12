import { WAMessage, WAMessageUpdate } from "baileys";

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
  onMessageUpdated?: (message: WAMessageUpdate) => any;
  onMessageReceived?: (message: WAMessage) => any;
}