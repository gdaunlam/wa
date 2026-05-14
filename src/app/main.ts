import { SessionManager } from "./domain/session/SessionManager";
import { SQLiteAdapter } from "./domain/session/SqliteAdapter";
import { Sender } from "./domain/send/Sender";
import QRCode from "qrcode";
import fs from "fs";
import path from "path";
import { WAMessage } from "baileys";
import { Saver } from "./domain/save/Saver";
import { setupRest } from "./presentation/rest/express";

const QR_IMAGE_PATH = path.join(__dirname, "../../data/qr.png");
const DB_PATH = path.join(__dirname, "../../data/wa_credentials/database.db");
const SAVES_PATH = path.join(__dirname, "../../data");
const HTTP_PORT = parseInt(process.env.HTTP_PORT || "3010", 10);

async function main() {
  const adapter = new SQLiteAdapter({ databasePath: DB_PATH, sessionId: "default-session" });

  const client = new SessionManager(
    adapter,
    false ? new Saver(SAVES_PATH) : undefined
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
  });

  client.setOptions({
    printQR: false,
  });

  client.start();

  const app = setupRest({ sender: new Sender(client) });
  const server = app.listen(HTTP_PORT, () => {
    console.log(`HTTP server running on port ${HTTP_PORT}`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    console.error('Error at Server:', err.message);
    process.exit(1);
  });

  process.on('SIGTERM', () => {
    console.log('[Shutdown] SIGTERM received');
    server.close(async () => {
      try {
        await adapter.close();
      } catch (err) {
        console.error('[Shutdown] adapter.close() failed:', err);
      }
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('[Shutdown] SIGINT received');
    server.close(async () => {
      try {
        await adapter.close();
      } catch (err) {
        console.error('[Shutdown] adapter.close() failed:', err);
      }
      process.exit(0);
    });
  });
}

main();