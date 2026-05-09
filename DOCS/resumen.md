# Resumen Rápido - wa-multi-session

## Inicialización

```javascript
const { Whatsapp, SQLiteAdapter } = require('wa-multi-session');

const whatsapp = new Whatsapp({
  adapter: new SQLiteAdapter(),
  onConnecting: (sid) => console.log(`${sid} conectando`),
  onConnected: (sid) => console.log(`${sid} conectado`),
  onDisconnected: (sid) => console.log(`${sid} desconectado`),
  onQRUpdated: ({ sid, qr }) => console.log('Nuevo QR'),
  onMessageReceived: (msg) => console.log('Mensaje:', msg.key.remoteJid),
});
```

---

## Sesiones

```javascript
// Crear sesión con QR
await whatsapp.startSession("mi_sesion", { printQR: true });

// Crear sesión con pairing code (experimental)
await whatsapp.startSessionWithPairingCode("mi_sesion", {
  phoneNumber: "5491150148177",
  onPairingCode: (code) => console.log(code),
});

// Listar sesiones
const sessions = await whatsapp.getSessionsIds();

// Obtener sesión
const session = await whatsapp.getSessionById("mi_sesion");

// Eliminar sesión
await whatsapp.deleteSession("mi_sesion");
```

---

## Enviar mensajes

```javascript
// Texto
await whatsapp.sendText({ sessionId: "s1", to: "5491150148177", text: "Hola" });

// Imagen
await whatsapp.sendImage({ sessionId: "s1", to: "5491150148177", media: "./img.png", text: "Caption" });

// Video
await whatsapp.sendVideo({ sessionId: "s1", to: "5491150148177", media: "./vid.mp4" });

// Documento
await whatsapp.sendDocument({ sessionId: "s1", to: "5491150148177", media: "./doc.pdf", filename: "doc.pdf" });

// Audio
await whatsapp.sendAudio({ sessionId: "s1", to: "5491150148177", media: "./audio.mp3", asVoiceNote: true });

// Sticker
await whatsapp.sendSticker({ sessionId: "s1", to: "5491150148177", media: "./sticker.webp" });

// Poll
await whatsapp.sendPoll({ sessionId: "s1", to: "5491150148177", poll: { name: "Pregunta", values: ["A", "B"], selectableCount: 1 } });

// Typing
await whatsapp.sendTypingIndicator({ sessionId: "s1", to: "5491150148177", duration: 3000 });
```

---

## Recibir mensajes

```javascript
onMessageReceived: async (msg) => {
  const texto = msg.message?.conversation?.[0];
  const jid = msg.key.remoteJid;
  const esGrupo = jid?.endsWith('@g.us');

  // Guardar medios
  if (msg.message?.imageMessage) await msg.saveImage("./img.jpg");
  if (msg.message?.videoMessage) await msg.saveVideo("./vid.mp4");
  if (msg.message?.documentMessage) await msg.saveDocument("./doc");

  // Responder con quote
  await whatsapp.sendText({ sessionId: msg.sessionId, to: jid, text: "OK", answering: msg });
}
```

---

## Utilidades

```javascript
// Marcar leído
await whatsapp.readMessage({ sessionId: "s1", key: msg.key });

// Info perfil
const profile = await whatsapp.getProfile({ sessionId: "s1", target: "5491150148177" });

// Verificar existe
const existe = await whatsapp.isExist({ sessionId: "s1", to: "5491150148177" });

// Group metadata
const meta = await session.sock.groupMetadata("123@g.us");

// Group invite info
const info = await session.sock.groupGetInviteInfo("CODIGO");
```

---

## Formato de números

- Número: `5491150148177`
- JID usuario: `5491150148177@s.whatsapp.net`
- JID grupo: `123456789-987654321@g.us`

---

## Archivos de documentación

- [Inicialización](./inicializacion.md)
- [Crear sesión](./crear-sesion.md)
- [Eliminar sesión](./eliminar-sesion.md)
- [Listar sesiones](./listar-sesiones.md)
- [Enviar mensajes](./enviar-mensajes.md)
- [Recibir mensajes](./recibir-mensajes.md)
- [Utilidades](./utilidades.md)
- [Obtener ID de grupo](./obtener-id-grupo.md)