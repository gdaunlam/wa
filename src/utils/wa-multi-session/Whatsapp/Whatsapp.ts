import { StartSessionParams, StartSessionWithPairingCodeParams, SendMessageTypes, SendMediaTypes, SendTypingTypes, SendPollTypes } from "../Types";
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
  onConnecting?: (_sessionId: string) => unknown;
  onConnected?: (_sessionId: string) => unknown;
  onDisconnected?: (_sessionId: string) => unknown;
  onPairingCode?: (sessionId: string, code: string) => void;
  onMessageUpdated?: (data: MessageUpdated) => unknown;
  onMessageReceived?: (msg: MessageReceived) => unknown;
  onQRUpdated?: (_qr: string) => unknown;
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

  sendText = (props: SendMessageTypes) => this.sender.sendText(props);
  sendImage = (props: SendMediaTypes) => this.sender.sendImage(props);
  sendVideo = (props: SendMediaTypes) => this.sender.sendVideo(props);
  sendDocument = (props: SendMediaTypes) => this.sender.sendDocument(props);
  sendAudio = (props: SendMediaTypes) => this.sender.sendAudio(props);
  sendSticker = (props: SendMediaTypes) => this.sender.sendSticker(props);
  sendPoll = (props: SendPollTypes) => this.sender.sendPoll(props);
  sendTypingIndicator = (props: SendTypingTypes) => this.sender.sendTypingIndicator(props);

  getProfile = (props: { sessionId: string; target: string }) => this.profileService.getProfile(props);
  isExist = (props: SendMessageTypes) => this.profileService.isExist(props);
  readMessage = (props: { sessionId: string; key: import("baileys").proto.IMessageKey }) => this.profileService.readMessage(props);
}