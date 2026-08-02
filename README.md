# wa-gateway — REST API simple sobre Baileys para automatizar WhatsApp

## Propósito

Una **API REST minimalista** que envuelve la sesión de WhatsApp expuesta por Baileys, pensada como **base sobre la que construir respuestas automatizadas** (bots, integraciones, flujos conversacionales).

El objetivo final es **integrar un LLM** para responder mensajes de forma inteligente, pero la API es **de propósito general**: sirve para cualquier sistema que necesite enviar mensajes a WhatsApp de forma programática (alertas, notificaciones, atención al cliente, integraciones con sistemas externos, etc.) sin tener que pelearse con el protocolo de WhatsApp Web.

Si querés tener un bot corriendo en 5 minutos, este es el punto de partida.

## Features

- **Envío de mensajes**: texto, imágenes, videos, documentos, audios, stickers, encuestas y botones.
- **Indicador "escribiendo..."**: endpoints para iniciar y detener el typing indicator.
- **Conversión automática de números a JID**: pasás un número con o sin código de país y la API lo formatea correctamente para Baileys (soporta también JIDs de grupo).
- **Persistencia de sesión**: la credenciales de WhatsApp se guardan en SQLite y se restauran automáticamente al reiniciar — no hay que re-escanear el QR cada vez.
- **Callbacks de conexión**: `onConnecting`, `onConnected`, `onDisconnected`, `onMessageReceived`, `onQRUpdated`.
- **Colección de Postman** lista para probar todos los endpoints.

## ⚠️ Disclaimer importante

**WhatsApp no permite el uso de clientes no oficiales.** Este proyecto usa [Baileys](https://github.com/WhiskeySockets/Baileys), que es una implementación no oficial del protocolo de WhatsApp Web. Usarlo puede:

- Resultar en el **baneo temporal o permanente** del número asociado.
- Dejar de funcionar en cualquier momento si WhatsApp cambia el protocolo.
- Violar los Términos de Servicio de WhatsApp.

**No usar con números personales importantes.** Para producción a escala, evaluar [WhatsApp Business API oficial](https://business.whatsapp.com/).

## Stack

- **TypeScript** + Node.js 20+
- **Express 5** — servidor HTTP
- **Baileys 7** — cliente de WhatsApp Web (no oficial)
- **SQLite** (`sqlite3`) — persistencia de credenciales y estado de sesión
- **pino** — logging
- **qrcode** — generación del QR de vinculación
- **nodemon** + **tsx** — hot reload en dev

## Endpoints REST

Levanta por defecto en `http://localhost:3010` (configurable via `HTTP_PORT`).

### Envío de mensajes

| Método | Ruta                          | Body                                                                                |
| ------ | ----------------------------- | ----------------------------------------------------------------------------------- |
| POST   | `/api/send/text`              | `{ "to": "...", "text": "...", "isGroup"?: bool }`                                   |
| POST   | `/api/send/image`             | `{ "to": "...", "media": "<url\|Buffer>", "text"?: "...", "isGroup"?: bool }`       |
| POST   | `/api/send/video`             | `{ "to": "...", "media": "<url\|Buffer>", "text"?: "...", "isGroup"?: bool }`       |
| POST   | `/api/send/document`          | `{ "to": "...", "filename": "...", "media": "<url\|Buffer>", "isGroup"?: bool }`    |
| POST   | `/api/send/audio`             | `{ "to": "...", "media": "<url\|Buffer>", "isGroup"?: bool }`                       |
| POST   | `/api/send/sticker`           | `{ "to": "...", "media": "<url\|Buffer>", "isGroup"?: bool }`                       |
| POST   | `/api/send/poll`              | `{ "to": "...", "poll": { "name": "...", "values": [...], "selectableCount"?: n } }`|
| POST   | `/api/send/buttons`           | `{ "to": "...", "title"?: "...", "footer"?: "...", "buttonText": "...", "buttons": [...] }` |

### Presencia

| Método | Ruta                            | Body                                  |
| ------ | ------------------------------- | ------------------------------------- |
| POST   | `/api/presence/typing/start`    | `{ "to": "...", "duration": n }`      |
| POST   | `/api/presence/typing/stop`     | `{ "to": "...", "duration": n }`      |

### Formato de `to`

- **Número**: `"5491123456789"` (con o sin `+`, espacios, guiones).
- **Grupo**: `"1234567890-1234567890"` (el flag `isGroup: true` se puede omitir si el formato ya incluye el guion).
- **JID directo**: `"...@s.whatsapp.net"` o `"...@g.us"` — se respeta tal cual.

Hay una colección de Postman con todos los requests preconfigurados en [`postman/WhatsApp_Gateway_API.postman_collection.json`](./postman/WhatsApp_Gateway_API.postman_collection.json).

## Requisitos

- Node.js 20+ (probado con 20.x)
- npm **o** pnpm (el proyecto incluye `pnpm-lock.yaml` y `pnpm-workspace.yaml`, así que pnpm es el "oficial")
- Un número de WhatsApp disponible para escanear el QR la primera vez

## Setup

```bash
# instalar deps
pnpm install   # o npm install

# correr en dev (con hot reload)
pnpm dev       # equivalente a: nodemon --exec tsx src/app/main.ts

# compilar a JS
pnpm build

# correr el build
pnpm start
```

### Primera ejecución

1. Levantás el server (`pnpm dev`).
2. La primera vez se genera un **QR** que se guarda en `data/qr.png`.
3. Abrí WhatsApp en el teléfono → menú ⋮ → **Dispositivos vinculados** → **Vincular un dispositivo** → escaneá ese QR.
4. Las credenciales se guardan en `data/wa_credentials/database.db` (SQLite).
5. En próximos reinicios, **no necesitás re-escanear** — la sesión se restaura automáticamente.

## Variables de entorno

| Variable   | Default | Descripción                              |
| ---------- | ------- | ---------------------------------------- |
| `HTTP_PORT` | `3010`  | Puerto del servidor HTTP                 |

## Estructura del proyecto

```
src/app/
├── main.ts                          # Entry point: instancia adapter, sesión, REST
├── domain/
│   ├── session/
│   │   ├── SessionManager.ts        # Wrapper sobre Baileys (startSession, callbacks)
│   │   ├── SqliteAdapter.ts         # Persistencia de creds en SQLite
│   │   └── Types.ts                 # Tipos de callbacks y opciones
│   ├── send/
│   │   ├── Sender.ts                # API de envío (text, media, poll, buttons...)
│   │   └── types.ts                 # Tipos de payloads
│   ├── save/
│   │   └── Saver.ts                 # Hook para guardar mensajes recibidos
│   ├── profile/
│   │   └── ProfileService.ts        # Servicios sobre el perfil
│   └── shared/utils/
│       └── phone-to-jid.ts          # Conversión número → JID
└── presentation/rest/
    ├── express.ts                   # Setup de Express + rutas
    └── handlers/
        └── MessageHandler.ts        # Handlers de los endpoints POST
```

## Persistencia y datos locales

Todo lo generado en runtime se guarda en `data/` (ignorado por `.gitignore`):

```
data/
├── qr.png                           # QR generado al conectar
├── wa_credentials/
│   └── database.db                  # SQLite con credenciales de Baileys
└── messages/                        # Mensajes recibidos (Saver, opcional)
```

Esos archivos **no deben commitearse** y ya están excluidos por el `.gitignore`.

## Reglas del proyecto

Antes de tocar cualquier script, **leer y comprender** [`AGENTS.md`](./AGENTS.md). Contiene las reglas no obvias que aprendimos a fuerza de errores:

- No usar `deleteSession()` para regenerar QR (destruye credenciales y puede causar baneo).
- Usar `process.stdin.resume()` en vez de timers arbitrarios para mantener el proceso vivo.
- `onQRUpdated` va en `startSession(options)`, no en el constructor.
- Dejar que Baileys maneje reconexiones automáticamente.

## Roadmap

- [ ] **Webhook para mensajes recibidos**: hoy `onMessageReceived` solo loguea; falta exponerlo por HTTP.
- [ ] **Integración con LLM**: el objetivo final — endpoint que recibe un mensaje, lo manda al LLM y devuelve la respuesta al mismo chat.
- [ ] **Multi-sesión**: actualmente se inicializa con `sessionId: "default-session"`; falta exponer el sessionId por request o por path.
- [ ] **Auth en los endpoints REST**: cualquiera que llegue al puerto puede enviar mensajes.

## Referencias

- [Baileys](https://github.com/WhiskeySockets/Baileys) — cliente no oficial de WhatsApp Web.
- [`wa-multi-session`](https://github.com/mimamch/wa-multi-session) — la librería que estamos extendiendo (las reglas de [`AGENTS.md`](./AGENTS.md) vienen del análisis de su código fuente).