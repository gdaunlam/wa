import { SendMessageTypes } from "../Types/send";
import { phoneToJid } from "./phone-to-jid";

interface IsExistSession {
  sock: { onWhatsApp: (jid: string) => Promise<any[]>; groupMetadata: (jid: string) => Promise<{ id: string }> };
}

export const isExist = async (
  session: IsExistSession | null,
  { to, isGroup = false }: SendMessageTypes
): Promise<boolean> => {
  if (!session) throw new Error("Session not found");
  const receiver = phoneToJid({ to, isGroup });
  if (!isGroup) {
    return Boolean((await session.sock.onWhatsApp(receiver))?.[0]?.exists);
  }
  return Boolean((await session.sock.groupMetadata(receiver)).id);
};
