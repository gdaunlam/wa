import { SessionManager } from "./domain/session/SessionManager";
import { SQLiteAdapter } from "./domain/session/SqliteAdapter";
import QRCode from "qrcode";
import fs from "fs";
import path from "path";
import { WAMessage } from "baileys";
import { Saver } from "./domain/save/Saver";

const QR_IMAGE_PATH = path.join(__dirname, "../../data/qr.png");
const DB_PATH = path.join(__dirname, "../../data/wa_credentials/database.db");
const SAVES_PATH = path.join(__dirname, "../../data");

async function main() {
  console.log("Iniciando WhatsApp con sesión persistente...\n");

  const client = new SessionManager(
    new SQLiteAdapter({ databasePath: DB_PATH, sessionId: "default-session" }),
    new Saver(SAVES_PATH)
  );

  client.setCallbacks({
    onConnecting: () => {
      console.log("Intentando conectar...");
    },
    onConnected: () => {
      console.log("✅ CONECTADO EXITOSAMENTE.");
      console.log("La sesión se ha guardado. No será necesario escanear el QR en futuros reinicios a menos que cierres sesión en el teléfono.\n");
    },
    onDisconnected: () => {
      console.log("❌ Desconectado.");
    },
    onMessageReceived: (msg: WAMessage) => {
      const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (texto) {
        console.log(`📩 Mensaje de ${msg.key.remoteJid}: ${texto.substring(0, 50)}`);
      }
    },
    onQRUpdated: async (qr: string) => {
      console.log("🔄 Nuevo QR recibido. Guardando imagen...");
      try {
        const buffer = await QRCode.toBuffer(qr);
        fs.writeFileSync(QR_IMAGE_PATH, buffer);
        console.log(`✅ QR guardado en ${QR_IMAGE_PATH}. Por favor, escanéalo.`);
      } catch (e: unknown) {
        const errorMessage = (e as { message?: string })?.message || 'Unknown error';
        console.error("❌ Error al guardar el QR:", errorMessage);
      }
    },
  })

  client.setOptions({
    printQR: false,
  })

  await client.start();
  process.stdin.resume();
}

main();