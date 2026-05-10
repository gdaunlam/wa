import { SessionManager } from "../Session/SessionManager";
import { phoneToJid } from "../Utils";
import { SendMessageTypes, SendReadTypes } from "../Types/send";
import { GetProfileInfoProps } from "../Types/profile";

export class ProfileService {
  constructor(private sessionManager: SessionManager) {}

  async getProfile(props: GetProfileInfoProps) {
    const session = await this.sessionManager.getSessionByIdReadyOrThrow(props.sessionId);
    const [profilePictureUrl, status] = await Promise.allSettled([
      session.sock.profilePictureUrl(props.target, "image", 5000),
      session.sock.fetchStatus(props.target),
    ]);
    return {
      profilePictureUrl: profilePictureUrl.status === "fulfilled" ? profilePictureUrl.value || null : null,
      status: status.status === "fulfilled" ? status.value || null : null,
    };
  }

  async isExist(props: SendMessageTypes): Promise<boolean> {
    const session = await this.sessionManager.getSessionByIdReadyOrThrow(props.sessionId);
    const receiver = phoneToJid({ to: props.to, isGroup: props.isGroup });
    if (!props.isGroup) {
      return Boolean((await session.sock.onWhatsApp(receiver))?.[0]?.exists);
    }
    return Boolean((await session.sock.groupMetadata(receiver)).id);
  }

  async readMessage(props: SendReadTypes) {
    const session = await this.sessionManager.getSessionByIdReadyOrThrow(props.sessionId);
    await session.sock.readMessages([props.key]);
  }
}