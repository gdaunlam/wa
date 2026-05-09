# Obtener ID de Grupo

## Desde enlace de invitación

El método `groupGetInviteInfo` no está expuesto directamente en la API de wa-multi-session. Hay que accederlo via el socket de Baileys:

```javascript
const session = await whatsapp.getSessionById("mi_sesion");

const inviteCode = "ABCDefgh123456";  // código del link https://chat.whatsapp.com/ABCDefgh123456

const groupInfo = await session.sock.groupGetInviteInfo(inviteCode);
console.log('Group JID:', groupInfo.id);  // 123456789-987654321@g.us
console.log('Nombre:', groupInfo.subject);
```

---

## Desde mensaje entrante

Cuando un grupo te escribe, el JID viene en el mensaje:

```javascript
whatsapp.onMessageReceived = async (msg) => {
  if (msg.key.remoteJid?.endsWith('@g.us')) {
    console.log('Group JID:', msg.key.remoteJid);
    // Ya tenés el JID sin necesidad de buscarlo
  }
};
```

---

## Formato de JIDs

| Tipo | Formato | Ejemplo |
|------|---------|---------|
| Usuario | NUMERO@s.whatsapp.net | 5491150148177@s.whatsapp.net |
| Grupo | NUMERO@g.us | 123456789-987654321@g.us |

---

## Enviar mensaje a grupo

```javascript
await whatsapp.sendText({
  sessionId: "mi_sesion",
  to: "123456789-987654321@g.us",
  text: "Hola grupo!",
});
```