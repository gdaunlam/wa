# Whatsapp Multi Session

> Single-session implementation built on top of [Baileys](https://github.com/WhiskeySockets/Baileys).

Lightweight library for whatsapp. Not require Selenium or any other browser.

## Installation

```bash
npm install wa-multi-session@latest
```

## Initialization

```ts
import { SessionManager, SQLiteAdapter } from "wa-multi-session";

const adapter = new SQLiteAdapter({
  databasePath: "./wa_credentials/database.db",
});

const whatsapp = new SessionManager(adapter, {
  onConnecting: () => {
    console.log("Connecting...");
  },
  onConnected: () => {
    console.log("Connected");
  },
  onDisconnected: () => {
    console.log("Disconnected");
  },
  onQRUpdated: (qr) => {
    console.log("QR Code:", qr);
  },
  onMessageReceived: (msg) => {
    console.log("Message received:", msg);
  },
});
```

## Start Session

Start session with QR Code:

```ts
const session = await whatsapp.startSession({
  printQR: true,
});
```

Start session with Pairing Code (Phone Number) (Experimental):

```ts
const session = await whatsapp.startSession({
  phoneNumber: "6281234567890",
  onPairingCode(code) {
    console.log(`Pairing Code: ${code}`);
  },
});
```

## Send Message

Send Text Message:

```ts
const sock = whatsapp.getSocket();
await sock.sendMessage("6281234567890@s.whatsapp.net", { text: "Hi there!" });
```

## Adapter Options

Use custom credentials directory:

```ts
const adapter = new SQLiteAdapter({
  databasePath: "my_custom_dir/database.db",
});
```

## Also Visit

Headless WhatsApp Gateway API - [wa-gateway](https://www.github.com/mimamch/wa-gateway)

## Authors

- [@mimamch](https://www.github.com/mimamch)

## Feedback

mimamch28@gmail.com