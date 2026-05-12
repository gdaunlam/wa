import { downloadMediaMessage, WAMessage } from "baileys";
import { writeFile } from "fs/promises";
import path from "path";

const MEDIA_ATTRIBUTES: (keyof NonNullable<WAMessage['message']>)[] = [
  "imageMessage",
  "videoMessage",
  "audioMessage",
]
const DOCUMENT_ATTRIBUTES: (keyof NonNullable<WAMessage['message']>)[] = [
  "documentMessage",
]

const MIME_TYPES_TO_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "video/mp4": "mp4",
  "application/pdf": "pdf",
  "audio/ogg": "ogg",
}

export class Saver {
  constructor(private dir: string) { }

  async save(msg: WAMessage) {
    const saveConditions = [...MEDIA_ATTRIBUTES, ...DOCUMENT_ATTRIBUTES].some(media => msg.message?.[media])
    if (!saveConditions || !msg.message) return
    let messageType = Object.keys(msg.message!)[0] as keyof NonNullable<WAMessage['message']>

    let name = msg.messageTimestamp ?? new Date().getTime().toString()
    if (DOCUMENT_ATTRIBUTES.includes(messageType)) {
      const ext = msg.message?.documentMessage?.fileName?.split(".").pop();
      name += "." + ext;
    }
    const hasMimetype = typeof msg.message[messageType] === "object" && msg.message[messageType] && "mimetype" in msg.message[messageType] && msg.message?.[messageType]?.mimetype
    if (MEDIA_ATTRIBUTES.includes(messageType) && hasMimetype) {
      const ext = MIME_TYPES_TO_EXTENSIONS[(msg.message[messageType] as { mimetype: string }).mimetype]
      name += "." + ext;
    }
    const buf = await downloadMediaMessage(msg, "buffer", {}, undefined);
    const filePath = path.join(this.dir, name.toString());
    await writeFile(filePath, buf.toString("base64"), "base64");
  }
}