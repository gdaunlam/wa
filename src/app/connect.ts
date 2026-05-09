import { Whatsapp, SQLiteAdapter } from "../utils/wa-multi-session";
import QRCode from "qrcode";
import fs from "fs";
import path from "path";

const SESSION_ID = "wa-session";
const QR_IMAGE_PATH = path.join(__dirname, "../../data/qr.png");
const DB_PATH = path.join(__dirname, "../../data/wa_credentials/database.db");

let isConnected = false;

async function main() {
  console.log("Iniciando WhatsApp con sesión persistente...\n");

  const whatsapp = new Whatsapp({
    adapter: new SQLiteAdapter({
      databasePath: DB_PATH,
    }),
    onConnecting: () => {
      console.log(`[${SESSION_ID}] Intentando conectar...`);
    },
    onConnected: (sessionId: string) => {
      isConnected = true;
      console.log(`\n[${sessionId}] ✅ CONECTADO EXITOSAMENTE.`);
      console.log("La sesión se ha guardado. No será necesario escanear el QR en futuros reinicios a menos que cierres sesión en el teléfono.\n");
    },
    onDisconnected: (sessionId: string) => {
      console.log(`[${sessionId}] ❌ Desconectado. La librería intentará reconectar automáticamente.`);
      isConnected = false;
    },
    onMessageReceived: (msg: any) => {
      const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (texto) {
        console.log(`📩 Mensaje de ${msg.key.remoteJid}: ${texto.substring(0, 50)}`);
      }
    },
  });

  try {
    await whatsapp.startSession(SESSION_ID, {
      printQR: false,
      onQRUpdated: async (qr: string) => {
        if (isConnected) {
          console.log("⚠️ Se ha solicitado un nuevo QR a pesar de estar conectado. La sesión podría haberse invalidado.");
        }
        console.log(`🔄 Nuevo QR recibido para la sesión [${SESSION_ID}]. Guardando imagen...`);
        try {
          const buffer = await QRCode.toBuffer(qr);
          fs.writeFileSync(QR_IMAGE_PATH, buffer);
          console.log(`✅ QR guardado en ${QR_IMAGE_PATH}. Por favor, escanéalo.`);
        } catch (e: any) {
          console.error("❌ Error al guardar el QR:", e.message);
        }
      },
    });

    console.log("Sesión iniciada. Esperando eventos...");

  } catch (error: any) {
    console.error("Error al iniciar la sesión:", error.message);
    if (error.message.includes("already exists")) {
      console.log("La sesión ya estaba activa. Escuchando eventos actuales.");
    } else {
      throw error;
    }
  }

  process.stdin.resume();
}

main().catch(console.error);
