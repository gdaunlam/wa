import { WAMessage, proto } from "baileys";

export interface SendMessageTypes {
  to: string | number;
  text?: string;
  sessionId: string;
  isGroup?: boolean;
  answering?: WAMessage;
}

export interface SendMediaTypes extends SendMessageTypes {
  media?: string | Buffer;
}

export interface SendTypingTypes extends SendMessageTypes {
  duration: number;
}

export interface SendReadTypes {
  sessionId: string;
  key: proto.IMessageKey;
}

export interface SendPollTypes extends SendMessageTypes {
  poll: {
    name: string;
    values: string[];
    selectableCount?: number;
  };
}