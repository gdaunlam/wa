import { StartSessionParams, StartSessionWithPairingCodeParams } from "../Types";
import { SessionManager } from "../Session/SessionManager";
import { Sender } from "../Send/Sender";
import { ProfileService } from "../Profile/ProfileService";
import { Adapter } from "../Adapter/Adapter";
import { MessageReceived, MessageUpdated } from "../Types";
import { LevelWithSilentOrString } from "pino";

export type WhatsappConstructorProps = {
  adapter: Adapter;
  autoLoad?: boolean;
  debugLevel?: LevelWithSilentOrString;
  onConnecting?: (sessionId: string) => any;
  onConnected?: (sessionId: string) => any;
  onDisconnected?: (sessionId: string) => any;
  onPairingCode?: (sessionId: string, code: string) => void;
  onMessageUpdated?: (data: MessageUpdated) => any;
  onMessageReceived?: (msg: MessageReceived) => any;
  onQRUpdated?: (qr: string) => any;
};

export class WhatsApp {
  private sessionManager: SessionManager;
  private sender: Sender;
  private profileService: ProfileService;

  constructor(props: WhatsappConstructorProps) {
    this.sessionManager = new SessionManager(props.adapter, {
      onConnecting: props.onConnecting,
      onConnected: props.onConnected,
      onDisconnected: props.onDisconnected,
      onPairingCode: props.onPairingCode,
      onMessageUpdated: props.onMessageUpdated,
      onMessageReceived: props.onMessageReceived,
    }, false);
    this.sender = new Sender(this.sessionManager);
    this.profileService = new ProfileService(this.sessionManager);
  }

  async startSession(sessionId: string, options: StartSessionParams = { printQR: true }) {
    return this.sessionManager.startSession(sessionId, options);
  }

  async startSessionWithPairingCode(sessionId: string, options: StartSessionWithPairingCodeParams) {
    return this.sessionManager.startSessionWithPairingCode(sessionId, options);
  }

  async deleteSession(sessionId: string) {
    return this.sessionManager.deleteSession(sessionId);
  }

  async getSessionsIds(): Promise<string[]> {
    return this.sessionManager.getSessionsIds();
  }

  async getSessionById(sessionId: string) {
    return this.sessionManager.getSessionById(sessionId);
  }

  async load() {
    return this.sessionManager.load();
  }

  sendText = (props: any) => this.sender.sendText(props);
  sendImage = (props: any) => this.sender.sendImage(props);
  sendVideo = (props: any) => this.sender.sendVideo(props);
  sendDocument = (props: any) => this.sender.sendDocument(props);
  sendAudio = (props: any) => this.sender.sendAudio(props);
  sendSticker = (props: any) => this.sender.sendSticker(props);
  sendPoll = (props: any) => this.sender.sendPoll(props);
  sendTypingIndicator = (props: any) => this.sender.sendTypingIndicator(props);

  getProfile = (props: any) => this.profileService.getProfile(props);
  isExist = (props: any) => this.profileService.isExist(props);
  readMessage = (props: any) => this.profileService.readMessage(props);
}