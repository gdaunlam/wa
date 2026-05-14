import { WAMessage, proto } from "baileys";

export interface SendMessageTypes {
  to: string | number;
  text?: string;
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
  key: proto.IMessageKey;
}

export interface SendPollTypes extends SendMessageTypes {
  poll: {
    name: string;
    values: string[];
    selectableCount?: number;
  };
}

export interface SendButtonTypes extends SendMessageTypes {
  title?: string;
  footer?: string;
  buttonText: string;
  buttons: {
    title: string;
    id: string;
  }[];
}