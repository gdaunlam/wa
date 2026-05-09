# Crear Sesión

## Con QR Code (recomendado)

```javascript
const session = await whatsapp.startSession("mi_sesion", {
  printQR: true,  // muestra QR en terminal
});

session.ev.on('connection.update', ({ connection }) => {
  if (connection === 'open') console.log('Conectado!');
});
```

### Generar imagen QR para web/app

```javascript
const QRCode = require('qrcode');

const whatsapp = new Whatsapp({
  adapter: new SQLiteAdapter(),
  onQRUpdated: async ({ sessionId, qr }) => {
    const dataUrl = await QRCode.toDataURL(qr);
    // usar dataUrl en <img src=""> o guardar archivo
    const buffer = await QRCode.toBuffer(qr);
    require('fs').writeFileSync(`qr-${sessionId}.png`, buffer);
  },
});

await whatsapp.startSession("mi_sesion", { printQR: false });
```

---

## Con Pairing Code (experimental, beta)

```javascript
const session = await whatsapp.startSessionWithPairingCode("mi_sesion", {
  phoneNumber: "5491150148177",  // con código de país
  onPairingCode: (code) => {
    console.log('Código de emparejamiento:', code);
    // Ingresar este código en WhatsApp > Vincular dispositivo
  },
});
```

**Limitaciones:**
- Experimental (beta testing según autor)
- Puede fallar con "Connection Closed"
- No funciona en todos los países

---

## Estados de conexión

```javascript
session.ev.on('connection.update', ({ connection, qr }) => {
  if (qr) {
    // Nuevo QR disponible
  }
  if (connection === 'connecting') {
    // Conectando
  }
  if (connection === 'open') {
    // Conectado y autenticado
  }
  if (connection === 'close') {
    // Desconectado
  }
});
```