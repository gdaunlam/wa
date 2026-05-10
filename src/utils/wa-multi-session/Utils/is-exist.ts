import { SendMessageTypes } from "../Types/send";
import { phoneToJid } from "./phone-to-jid";

interface IsExistSession {
  onWhatsApp: (jid: string) => Promise<{ exists: boolean }[]>;
  groupMetadata: (_jid: string) => Promise<{ id: string }>;
}

export const isExist = async (
  session: IsExistSession | null,
  { to, isGroup = false }: SendMessageTypes
): Promise<boolean> => {
  if (!session) throw new Error("Session not found");
  const receiver = phoneToJid({ to, isGroup });
  if (!isGroup) {
    return Boolean((await session.onWhatsApp(receiver))?.[0]?.exists);
  }
  return Boolean((await session.groupMetadata(receiver)).id);
};