# Plan de Implementación: Refactorización wa-multi-session

## Problema Actual

El archivo `Whatsapp.ts` hace 3 cosas mezcladas:
1. Gestión de sesión (delega a SessionManager)
2. Envío de mensajes (8 métodos)
3. Consulta de perfil (getProfile, isExist, readMessage)

Además hay index concentradores que exportan todo desde todos lados, rompiendo la trazabilidad de imports.

## Arquitectura Objetivo

```
src/utils/wa-multi-session/
├── Session/
│   └── SessionManager.ts    # NO CAMBIA internamente
├── Send/
│   └── Sender.ts            # 8 métodos de envío
├── Profile/
│   └── ProfileService.ts    # getProfile, isExist, readMessage
├── Adapter/
│   ├── Adapter.ts
│   └── SqliteAdapter.ts     # SQLite adapter
├── Utils/
│   ├── index.ts             # KEPT - usado por SessionManager y módulos nuevos
│   └── (files: phone-to-jid, create-delay, error, json-parser, message-status, save-media)
├── Types/
│   ├── index.ts             # Tipos de sesión y mensajes
│   ├── profile.ts           # GetProfileInfoProps
│   ├── send.ts              # Tipos para envío (SendMessageTypes, etc)
│   └── LegacyStore.ts       # LegacyStore movido aquí
├── Defaults/
│   └── index.ts             # Constantes (CALLBACK_KEY, Messages, CREDENTIALS)
└── Error/
    └── index.ts             # WhatsappError

ELIMINADO:
- index.ts (concentrador principal)
- Whatsapp/ (directorio completo - refactorizado como facade)
- Session/index.ts
- Store/ (directorio completo - contenido es dead code)
- Adapter/index.ts
```

## Resumen de Issues Validados (5 agentes - ronda 2)

| Issue | Validez | Solución |
|-------|---------|----------|
| Breaking API change | VÁLIDO | WhatsApp se mantiene como facade |
| LegacyStore handling | VÁLIDO | Mover a Types/LegacyStore.ts |
| SqliteStore/useSQLiteAuthState dead code | VÁLIDO | Eliminar, son dead code |
| Sender necesita createDelay | VÁLIDO | Agregar createDelay a deps de Sender |
| Utils barrel no-addressed | VÁLIDO | Mantener Utils/index.ts |

## Dependencias entre módulos (CORREGIDAS)

```
SessionManager (expuesto)
    └── necesita: Adapter, Utils, Types, Defaults, Error

Sender (nuevo)
    └── recibe: SessionManager
    └── necesita: phoneToJid, createDelay, Types/send

ProfileService (nuevo)
    └── recibe: SessionManager
    └── necesita: phoneToJid, Types/send

WhatsApp (facade - KEPT)
    └── usa internamente: SessionManager, Sender, ProfileService
```

## Implementación Detallada

### 1. Crear `Types/LegacyStore.ts`

Mover desde `Store/Store.ts`:
```typescript
import { AuthenticationState } from "baileys";

export abstract class LegacyStore {
  abstract state: AuthenticationState;
  abstract saveCreds(): Promise<void>;
  abstract deleteCreds(): Promise<void>;
}
```

### 2. Crear `Types/send.ts`

Mover desde `Types/index.ts`:
- `SendMessageTypes`
- `SendMediaTypes`
- `SendTypingTypes`
- `SendPollTypes`
- `SendReadTypes`

### 3. Actualizar `Types/index.ts`

- Quitar tipos de envío (mover a Types/send.ts)
- Quitar import de LegacyStore (ya no existe en Store)
- Mantener: `MessageReceived`, `MessageUpdated`, `StartSessionParams`, `StartSessionWithPairingCodeParams`

### 4. Crear `Send/Sender.ts`

```typescript
import { SessionManager } from "../Session/SessionManager";
import { phoneToJid, createDelay } from "../Utils";
import { SendMessageTypes, SendMediaTypes, SendTypingTypes, SendPollTypes } from "../Types/send";

export class Sender {
  constructor(private sessionManager: SessionManager) {}

  async sendText(props: SendMessageTypes & { text: string }) {
    const session = await this.sessionManager.getSessionByIdReadyOrThrow(props.sessionId);
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    return session.sock.sendMessage(to, { text: props.text, linkPreview: null }, { quoted: props.answering });
  }

  async sendImage(props: SendMediaTypes) { /* ... */ }
  async sendVideo(props: SendMediaTypes) { /* ... */ }
  async sendDocument(props: SendMediaTypes & { filename: string }) { /* ... */ }
  async sendAudio(props: Omit<SendMediaTypes, "text"> & { asVoiceNote?: boolean }) { /* ... */ }
  async sendSticker(props: Omit<SendMediaTypes, "text">) { /* ... */ }
  async sendPoll(props: SendPollTypes) { /* ... */ }
  async sendTypingIndicator(props: SendTypingTypes) {
    const session = await this.sessionManager.getSessionByIdReadyOrThrow(props.sessionId);
    const to = phoneToJid({ to: props.to, isGroup: props.isGroup });
    await session.sock.sendPresenceUpdate("composing", to);
    await createDelay(props.duration);
    await session.sock.sendPresenceUpdate("available", to);
  }
}
```

### 5. Crear `Profile/ProfileService.ts`

```typescript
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
```

### 6. Refactorizar `Whatsapp/Whatsapp.ts` como Facade

Mantener el archivo pero cambiar implementación:
```typescript
import { SessionManager } from "../Session/SessionManager";
import { Sender } from "../Send/Sender";
import { ProfileService } from "../Profile/ProfileService";
import { SQLiteAdapter } from "../Adapter/SqliteAdapter";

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
  async deleteSession(sessionId: string) { return this.sessionManager.deleteSession(sessionId); }
  async getSessionsIds() { return this.sessionManager.getSessionsIds(); }
  async getSessionById(sessionId: string) { return this.sessionManager.getSessionById(sessionId); }
  async load() { return this.sessionManager.load(); }

  // Delegar a Sender
  sendText = (props: any) => this.sender.sendText(props);
  sendImage = (props: any) => this.sender.sendImage(props);
  sendVideo = (props: any) => this.sender.sendVideo(props);
  sendDocument = (props: any) => this.sender.sendDocument(props);
  sendAudio = (props: any) => this.sender.sendAudio(props);
  sendSticker = (props: any) => this.sender.sendSticker(props);
  sendPoll = (props: any) => this.sender.sendPoll(props);
  sendTypingIndicator = (props: any) => this.sender.sendTypingIndicator(props);

  // Delegar a ProfileService
  getProfile = (props: any) => this.profileService.getProfile(props);
  isExist = (props: any) => this.profileService.isExist(props);
  readMessage = (props: any) => this.profileService.readMessage(props);
}
```

### 7. Eliminar concentradores y dead code

Archivos a eliminar:
- `index.ts` (principal)
- `Whatsapp/index.ts`
- `Session/index.ts`
- `Store/index.ts`
- `Store/Store.ts`
- `Store/Sqlite.ts` (SQLiteStore y useSQLiteAuthState son dead code)
- `Adapter/index.ts`

### 8. Actualizar imports en SessionManager.ts

Cambiar:
```typescript
// ANTES (línea 29 - barrel)
import { createDelay, phoneToJid } from "../Utils";

// DESPUÉS (directo)
import { createDelay } from "../Utils/create-delay";
import { phoneToJid } from "../Utils/phone-to-jid";
```

### 9. Verificar que Utils/index.ts se mantiene

`Utils/index.ts` se mantiene porque:
- SessionManager lo usa (aunque debería convertirse a imports directos)
- Es util para exports convenientes

## Orden de implementación

1. Crear `Types/LegacyStore.ts` y `Types/send.ts`
2. Actualizar `Types/index.ts` (limpiar imports)
3. Crear `Send/Sender.ts`
4. Crear `Profile/ProfileService.ts`
5. Refactorizar `Whatsapp/Whatsapp.ts` como facade
6. Eliminar concentradores y dead code (Store/, Session/index.ts, Adapter/index.ts, index.ts)
7. Actualizar imports en SessionManager.ts (cambiar barrel por directos)
8. Build y verificar

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Ciclos de dependencia | SessionManager no importa de Sender/Profile |
| Imports barrel rotos | Convertir a imports directos en SessionManager |
| LegacyStore dangling import | Mover a Types/LegacyStore.ts |
| WhatsApp facade breaking | Mantener facade, solo refactorizar interno |