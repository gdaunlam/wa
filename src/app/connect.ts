import { SessionManager } from "../utils/wa-multi-session/Session/SessionManager";
import { SQLiteAdapter } from "../utils/wa-multi-session/Adapter/SqliteAdapter";
import QRCode from "qrcode";
import fs from "fs";
import path from "path";
import { MessageReceived } from "../utils/wa-multi-session/Types";

const QR_IMAGE_PATH = path.join(__dirname, "../../data/qr.png");
const DB_PATH = path.join(__dirname, "../../data/wa_credentials/database.db");

async function main() {
  console.log("Iniciando WhatsApp con sesión persistente...\n");

  const client = new SessionManager(
    new SQLiteAdapter({ databasePath: DB_PATH }),
    {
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
      onMessageReceived: (msg: MessageReceived) => {
        const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
        if (texto) {
          console.log(`📩 Mensaje de ${msg.key.remoteJid}: ${texto.substring(0, 50)}`);
        }
      },
    }
  );

  try {
    await client.startSession({
      printQR: false,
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
    });
    console.log("Sesión iniciada. Esperando eventos...");

  } catch (error: unknown) {
    const errorMessage = (error as { message?: string })?.message || 'Unknown error';
    console.error("Error al iniciar la sesión:", errorMessage);
    if (errorMessage.includes("already exists")) {
      console.log("La sesión ya estaba activa. Escuchando eventos actuales.");
    } else {
      throw error;
    }
  }

  process.stdin.resume();
}

main().catch(console.error);