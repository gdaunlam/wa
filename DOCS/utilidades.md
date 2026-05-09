# Utilidades

## Marcar mensaje como leído

```javascript
await whatsapp.readMessage({
  sessionId: "mi_sesion",
  key: msg.key,  // key del mensaje recibido
});
```

---

## Obtener info de perfil

```javascript
const profile = await whatsapp.getProfile({
  sessionId: "mi_sesion",
  target: "5491150148177",
});

console.log('Foto:', profile.profilePictureUrl);
console.log('Status:', profile.status);
```

---

## Verificar si existe usuario/grupo

```javascript
const existe = await whatsapp.isExist({
  sessionId: "mi_sesion",
  to: "5491150148177",
});

console.log('Existe:', existe);  // true o false
```

---

## Obtener metadata de grupo

```javascript
const session = await whatsapp.getSessionById("mi_sesion");

const metadata = await session.sock.groupMetadata("123456789-987654321@g.us");
console.log('Nombre:', metadata.subject);
console.log('Descripción:', metadata.desc);
console.log('Creador:', metadata.owner);
console.log('Miembros:', metadata.participants.length);
```

---

## Phone number a JID

```javascript
// No necesitas convertir manualmente
// La librería lo hace automáticamente
// Pero puedes usar el método phoneToJid si lo necesitas

const { phoneToJid } = require('wa-multi-session');

const jid = phoneToJid("5491150148177");
console.log(jid);  // 5491150148177@s.whatsapp.net
```