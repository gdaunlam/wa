import { SessionManager } from "../session/SessionManager";
import { SendMessageTypes, SendReadTypes } from "../send/types";
import { phoneToJid } from "../shared/utils/phone-to-jid";

export type GetProfileInfoProps = {
  target: string;
};

export class ProfileService {
  constructor(private client: SessionManager) {}

  async getProfile(props: GetProfileInfoProps) {
    const sock = this.client.getSocket();
    const [profilePictureUrl, status] = await Promise.allSettled([
      sock.profilePictureUrl(props.target, "image", 5000),
      sock.fetchStatus(props.target),
    ]);
    return {
      profilePictureUrl: profilePictureUrl.status === "fulfilled" ? profilePictureUrl.value || null : null,
      status: status.status === "fulfilled" ? status.value || null : null,
    };
  }

  async isExist(props: SendMessageTypes): Promise<boolean> {
    const sock = this.client.getSocket();
    const receiver = phoneToJid({ to: props.to, isGroup: props.isGroup });
    if (!props.isGroup) {
      return Boolean((await sock.onWhatsApp(receiver))?.[0]?.exists);
    }
    return Boolean((await sock.groupMetadata(receiver)).id);
  }

  async readMessage(props: SendReadTypes) {
    const sock = this.client.getSocket();
    await sock.readMessages([props.key]);
  }
}