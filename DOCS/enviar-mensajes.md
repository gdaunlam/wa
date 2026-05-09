# Enviar Mensajes

## Texto

```javascript
await whatsapp.sendText({
  sessionId: "mi_sesion",
  to: "5491150148177",
  text: "Hola mundo!",
});
```

---

## Imagen

```javascript
const fs = require('fs');

await whatsapp.sendImage({
  sessionId: "mi_sesion",
  to: "5491150148177",
  media: "./foto.png",  // Buffer o path o URL
  text: "Mira esta foto",  // caption (opcional)
});
```

---

## Video

```javascript
await whatsapp.sendVideo({
  sessionId: "mi_sesion",
  to: "5491150148177",
  media: "./video.mp4",
  text: "Mira este video",  // caption (opcional)
});
```

---

## Documento

```javascript
await whatsapp.sendDocument({
  sessionId: "mi_sesion",
  to: "5491150148177",
  media: "./archivo.pdf",
  filename: "documento.pdf",
  text: "Te envío el documento",  // (opcional)
});
```

---

## Audio / Nota de voz

```javascript
await whatsapp.sendAudio({
  sessionId: "mi_sesion",
  to: "5491150148177",
  media: "./audio.mp3",
  asVoiceNote: true,  // enviar como nota de voz (PTT)
});
```

---

## Sticker

```javascript
await whatsapp.sendSticker({
  sessionId: "mi_sesion",
  to: "5491150148177",
  media: "./sticker.webp",  // usar formato webp
});
```

---

## Encuesta (Poll)

```javascript
await whatsapp.sendPoll({
  sessionId: "mi_sesion",
  to: "5491150148177",
  poll: {
    name: "¿Cuál es tu lenguaje favorito?",
    values: ["JavaScript", "Python", "Go", "Rust"],
    selectableCount: 1,  // cuántas opciones puede seleccionar
  },
});
```

---

## Indicador de escritura (typing)

```javascript
await whatsapp.sendTypingIndicator({
  sessionId: "mi_sesion",
  to: "5491150148177",
  duration: 3000,  // milisegundos
});
```

---

## Responder/Quote mensaje

```javascript
// Primero obtener el mensaje entrante (msg)
// Luego usarlo en answering

await whatsapp.sendText({
  sessionId: "mi_sesion",
  to: "5491150148177",
  text: "Buena pregunta!",
  answering: mensajeEntrante,  // quote/reply al mensaje
});
```

---

## Enviar a grupo

```javascript
await whatsapp.sendText({
  sessionId: "mi_sesion",
  to: "123456789-987654321@g.us",
  text: "Hola grupo!",
});
```

## Notas

- `to` puede ser número (5491150148177) o JID (123456789-987654321@g.us)
-会自动检测如果是 grupo (tiene guion medio) no necesita `is_group`
- `media` puede ser Buffer, path local, o URL pública