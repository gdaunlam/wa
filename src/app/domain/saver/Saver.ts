import { downloadMediaMessage, WAMessage } from "baileys";
import { writeFile } from "fs/promises";

export class Saver {
  constructor(private path: string) { }

  async save(msg: WAMessage) {
    const mediaAttributes: (keyof NonNullable<WAMessage['message']>)[] = [
      "imageMessage",
      "videoMessage",
      "documentMessage",
      "audioMessage",
      "imageMessage",
    ]
    const saveConditions = mediaAttributes.some(media => msg.message?.[media])
    if (!saveConditions) return
    let path = this.path
    if (msg.message?.documentMessage) {
      const ext = msg.message.documentMessage.fileName?.split(".").pop();
      path += "." + ext;
    }
    const buf = await downloadMediaMessage(msg, "buffer", {}, undefined);
    await writeFile(path, buf.toString("base64"), "base64");
  }
}