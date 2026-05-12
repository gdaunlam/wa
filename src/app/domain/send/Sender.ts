import { SessionManager } from "../session/SessionManager";
import { phoneToJid } from "../shared/utils/phone-to-jid";
import { SendMessageTypes, SendMediaTypes, SendTypingTypes, SendPollTypes } from "./types";
import mime from "mime";

export class Sender {
  constructor(private client: SessionManager) { }

  async sendText(props: SendMessageTypes & { text: string }) {
    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return sock.sendMessage(to, { text: props.text, linkPreview: null }, { quoted: props.answering });
  }

  async sendImage(props: SendMediaTypes) {
    if (!props.media) throw new Error("Invalid Media");
    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return sock.sendMessage(to, {
      image: typeof props.media == "string" ? { url: props.media } : props.media,
      caption: props.text,
    }, { quoted: props.answering });
  }

  async sendVideo(props: SendMediaTypes) {
    if (!props.media) throw new Error("Invalid Media");
    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return sock.sendMessage(to, {
      video: typeof props.media == "string" ? { url: props.media } : props.media,
      caption: props.text,
    }, { quoted: props.answering });
  }

  async sendDocument(props: SendMediaTypes & { filename: string }) {
    if (!props.media) throw new Error("Invalid Media");
    const mimetype = mime.getType(props.filename);
    if (!mimetype) throw new Error("Filename must include valid extension");

    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return sock.sendMessage(to, {
      fileName: props.filename,
      document: typeof props.media == "string" ? { url: props.media } : props.media,
      mimetype,
      caption: props.text,
    }, { quoted: props.answering });
  }

  async sendAudio(props: Omit<SendMediaTypes, "text"> & { asVoiceNote?: boolean }) {
    if (!props.media) throw new Error("Invalid Media");

    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return sock.sendMessage(to, {
      audio: typeof props.media == "string" ? { url: props.media } : props.media,
      ptt: props.asVoiceNote ?? false,
    }, { quoted: props.answering });
  }

  async sendSticker(props: Omit<SendMediaTypes, "text">) {
    if (!props.media) throw new Error("Invalid Media");

    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return sock.sendMessage(to, {
      sticker: typeof props.media == "string" ? { url: props.media } : props.media,
    }, { quoted: props.answering });
  }

  async sendPoll(props: SendPollTypes) {
    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    const pollMsg = {
      poll: {
        name: props.poll.name,
        values: props.poll.values,
        selectableCount: props.poll.selectableCount || 1,
      },
    };
    return sock.sendMessage(to, pollMsg, { quoted: props.answering });
  }

  async startTypingIndicator(props: SendTypingTypes) {
    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    await sock.sendPresenceUpdate("composing", to);
  }

  async stopTypingIndicator(props: SendTypingTypes) {
    const sock = this.client.getSocket();
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    await sock.sendPresenceUpdate("available", to);
  }
}