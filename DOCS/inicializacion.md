# Inicialización

## Instalación

```bash
npm install wa-multi-session@latest
```

## Imports

```javascript
const { Whatsapp, SQLiteAdapter } = require('wa-multi-session');
// ó con RedisAdapter
const { Whatsapp, RedisAdapter } = require('wa-multi-session');
```

---

## Crear instancia

```javascript
const whatsapp = new Whatsapp({
  adapter: new SQLiteAdapter(),
  onConnecting: (sessionId) => console.log(`[${sessionId}] Conectando...`),
  onConnected: (sessionId) => console.log(`[${sessionId}] Conectado`),
  onDisconnected: (sessionId) => console.log(`[${sessionId}] Desconectado`),
  onQRUpdated: ({ sessionId, qr }) => console.log(`QR para ${sessionId}`),
  onMessageReceived: (msg) => console.log('Mensaje recibido'),
});
```

---

## Adapters

### SQLiteAdapter (local, sin servidor extra)

```javascript
const adapter = new SQLiteAdapter({
  databasePath: "./mi_carpeta/database.db",  // opcional, default: ./.wa-db
});
```

### RedisAdapter (para múltiples instancias)

```javascript
const adapter = new RedisAdapter({
  url: "redis://localhost:6379",
  keyPrefix: "mi_app:",  // opcional
});
```

---

## Iniciar múltiples sesiones desde storage

```javascript
const sessionIds = await whatsapp.loadSessionsFromStorage((sessionId) => ({
  printQR: false,
  onConnected: () => console.log(`${sessionId} listo`),
}));

console.log('Sesiones cargadas:', sessionIds);
```