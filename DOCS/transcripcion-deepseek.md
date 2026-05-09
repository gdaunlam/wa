# Transcripción - Análisis de DeepSeek sobre Scripts de WhatsApp

## Origen del problema

Un desarrollador creo un script que:
1. Cada 10 segundos eliminaba la sesión con `deleteSession()`
2. Volvía a crear una sesión nueva para pedir un nuevo QR
3. Usaba `setTimeout(300000)` para mantener el proceso vivo

El usuario质疑ó estas decisiones y solicitó revisión.

---

## Hallazgos de DeepSeek (validado contra el código fuente)

### 1. La sesión se regenera automáticamente

Revisando `src/utils/wa-multi-session/Whatsapp/Whatsapp.ts`:
- La librería emite `onQRUpdated` cuando el QR expira o necesita refresh
- **No es necesario forzar un reinicio ni borrar la sesión**

```typescript
if (update.qr) {
  callback.get(CALLBACK_KEY.ON_QR)?.({
    sessionId,
    qr: update.qr,
  });
  options.onQRUpdated?.(update.qr);
}
```

### 2. Borrar la sesión es una acción destructiva

```typescript
async deleteSession(sessionId: string) {
  const session = await this.getSessionById(sessionId);
  try {
    await session?.sock.logout();
    await session?.store.clearCreds();
  } catch (error) {}
  session?.sock.end(undefined);
  this.sessions.delete(sessionId);
  this.retryCount.delete(sessionId);
  this.reconnecting.delete(sessionId);
}
```

**Problemas de borrar sesión:**
- Cierra la conexión y elimina las credenciales almacenadas
- El teléfono y servidor pierden el vínculo de confianza
- Obliga a escanear QR cada vez
- WhatsApp puede interpretar como actividad sospechosa
- **Riesgo de baneo**

### 3. El manejo actual es inestable

- Forzar eliminación y reconexión constante genera comportamiento errático
- "Parpadeo de sesión" es causa común de bloqueo de cuentas
- La librería (basada en Baileys) ya maneja esto de forma probada y segura

---

## Criterios que se deben respetar

| No hacer | Por qué |
|----------|---------|
| `deleteSession()` para refresh QR | Destruye credenciales, riesgo de ban |
| `setTimeout(XXX000)` para alive | Arbitrario, mal diseño |
| `onQRUpdated` en constructor | No existe ahí, va en startSession options |
| Lógica de retry manual | La librería ya lo hace (hasta 10 intentos) |
| Forzar reconexión con timers | La librería maneja natively |

| Sí hacer | Por qué |
|----------|---------|
| `process.stdin.resume()` | Correcto para proceso persistente |
| `onQRUpdated` en startSession options | Es el lugar correcto |
| Confiar en la reconexión automática | Basada en Baileys, ampliamente probada |
| Capturar error "already exists" | Permite reiniciar script sin cerrar sesión primero |
| Guardar QR solo cuando llega evento | El evento ya viene con el QR actualizado |

---

## Flujo correcto de conexión

```
1. Crear instancia WhatsApp con adapter
2. Definir callbacks en constructor (onConnecting, onConnected, onDisconnected)
3. Llamar startSession() UNA SOLA VEZ con onQRUpdated en options
4. La librería maneja:
   - Sesión existente → restaura sin pedir QR
   - QR expira → onQRUpdated con nuevo QR
   - Conexión perdida → reconecta automáticamente
5. process.stdin.resume() para mantener vivo
```

---

## Fuente de verdad

- Repositorio: https://github.com/mimamch/wa-multi-session
- Código de sesión: `src/utils/wa-multi-session/Whatsapp/Whatsapp.ts`
- La librería está basada en Baileys (https://github.com/WhiskeySockets/Baileys)