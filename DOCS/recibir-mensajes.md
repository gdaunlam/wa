# Recibir Mensajes

## Configuración del callback

```javascript
const whatsapp = new Whatsapp({
  adapter: new SQLiteAdapter(),
  onMessageReceived: async (msg) => {
    // msg contiene toda la información del mensaje
  },
});
```

---

## Estructura del mensaje

```javascript
onMessageReceived: async (msg) => {
  // Info básica
  console.log('Session:', msg.sessionId);
  console.log('De:', msg.key.remoteJid);        // JID del chat
  console.log('Remitente:', msg.key.participant);  // En grupos, quien envió
  console.log('ID mensaje:', msg.key.id);
  console.log('Mío:', msg.key.fromMe);         // true si lo envié yo

  // Contenido de texto
  const texto = msg.message?.conversation?.[0];
  const textoExtendido = msg.message?.extendedTextMessage?.text;
  const captionImagen = msg.message?.imageMessage?.caption;

  // Ignorar status broadcasts
  if (msg.key.remoteJid?.includes("status")) return;
};
```

---

## Detectar tipo de mensaje

```javascript
onMessageReceived: async (msg) => {
  if (msg.message?.imageMessage) {
    console.log('Es una imagen');
  }
  if (msg.message?.videoMessage) {
    console.log('Es un video');
  }
  if (msg.message?.documentMessage) {
    console.log('Es un documento');
  }
  if (msg.message?.audioMessage) {
    console.log('Es audio');
  }
  if (msg.message?.reactionMessage) {
    console.log('Es una reacción:', msg.message.reactionMessage.text);
  }
  if (msg.message?.conversation) {
    console.log('Es texto plano');
  }
};
```

---

## Guardar medios

```javascript
onMessageReceived: async (msg) => {
  if (msg.message?.imageMessage) {
    await msg.saveImage("./received.jpg");
  }
  if (msg.message?.videoMessage) {
    await msg.saveVideo("./received.mp4");
  }
  if (msg.message?.documentMessage) {
    await msg.saveDocument("./received_doc");  // sin extensión
  }
  if (msg.message?.audioMessage) {
    await msg.saveAudio("./received.mp3");
  }
};
```

---

## Ejemplo completo: Echo bot

```javascript
const whatsapp = new Whatsapp({
  adapter: new SQLiteAdapter(),
  onMessageReceived: async (msg) => {
    if (msg.key.fromMe) return;
    if (msg.key.remoteJid?.includes("status")) return;

    const sender = msg.key.participant || msg.key.remoteJid;

    // Marcar como leído
    await whatsapp.readMessage({
      sessionId: msg.sessionId,
      key: msg.key,
    });

    // Responder
    const texto = msg.message?.conversation || "";
    await whatsapp.sendText({
      sessionId: msg.sessionId,
      to: sender,
      text: `Recibí: ${texto}`,
      answering: msg,  // quote
    });
  },
});

// Iniciar sesión
await whatsapp.startSession("echo_bot", { printQR: true });
```