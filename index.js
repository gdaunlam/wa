const { Whatsapp, SQLiteAdapter } = require('wa-multi-session');
const QRCode = require('qrcode');
const fs = require('fs');

const SESSION_ID = 'wa-session';
const QR_IMAGE_PATH = './qr.png';

// Variable para controlar si ya estamos conectados
let isConnected = false;

async function main() {
  console.log('Iniciando WhatsApp con sesión persistente...\n');

  const whatsapp = new Whatsapp({
    // Se mantiene SQLite para simplicidad, es totalmente válido
    adapter: new SQLiteAdapter(),

    // Callbacks estándar
    onConnecting: () => {
      console.log(`[${SESSION_ID}] Intentando conectar...`);
    },
    onConnected: (sessionId) => {
      isConnected = true;
      console.log(`\n[${sessionId}] ✅ CONECTADO EXITOSAMENTE.`);
      console.log('La sesión se ha guardado. No será necesario escanear el QR en futuros reinicios a menos que cierres sesión en el teléfono.\n');
    },
    onDisconnected: (sessionId) => {
      // Esto solo debería pasar si se pierde la conexión de forma definitiva
      console.log(`[${sessionId}] ❌ Desconectado. La librería intentará reconectar automáticamente.`);
      isConnected = false;
    },
    onMessageReceived: (msg) => {
      const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
      if (texto) {
        console.log(`📩 Mensaje de ${msg.key.remoteJid}: ${texto.substring(0, 50)}`);
      }
    },
  });

  // Iniciar o restaurar la sesión
  // La magia ocurre aquí: si la sesión ya está guardada, se restaura sin pedir QR.
  // Si es nueva o ha expirado, la librería misma emitirá un nuevo QR a través del callback.
  try {
    await whatsapp.startSession(SESSION_ID, {
      printQR: false, // Ponlo en true si quieres verlo también en la consola

      // Callback que se ejecuta CADA VEZ que se necesita mostrar un QR (nuevo o refrescado)
      onQRUpdated: async (qr) => {
        // Si ya estábamos conectados, un nuevo QR podría significar un refresco forzoso,
        // pero lo manejamos igual: guardamos la imagen.
        if (isConnected) {
          console.log('⚠️ Se ha solicitado un nuevo QR a pesar de estar conectado. La sesión podría haberse invalidado.');
        }
        console.log(`🔄 Nuevo QR recibido para la sesión [${SESSION_ID}]. Guardando imagen...`);
        try {
          const buffer = await QRCode.toBuffer(qr);
          fs.writeFileSync(QR_IMAGE_PATH, buffer);
          console.log(`✅ QR guardado en ${QR_IMAGE_PATH}. Por favor, escanéalo.`);
        } catch (e) {
          console.error('❌ Error al guardar el QR:', e.message);
        }
      }
    });

    console.log('Sesión iniciada. Esperando eventos...');

  } catch (error) {
    console.error('Error al iniciar la sesión:', error.message);
    // Si el error es porque la sesión YA EXISTE y está corriendo, simplemente lo ignoramos.
    if (error.message.includes('already exists')) {
      console.log('La sesión ya estaba activa. Escuchando eventos actuales.');
    } else {
      throw error; // Relanzamos otros errores inesperados
    }
  }

  // Mantener el proceso vivo para siempre (en lugar de los 5 minutos arbitrarios)
  process.stdin.resume();
}

main().catch(console.error);