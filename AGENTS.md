# Agentes - wa-multi-session Guidelines

## Principios Fundamentales

### 1. No Destruir Sesiones para Regenerar QR

**Problema:** Llamar `deleteSession()` para forzar un nuevo QR destruye las credenciales de autenticación.

**Por qué está mal:**
- Elimina tokens de autenticación y claves de cifrado
- WhatsApp puede interpretar esto como actividad sospechosa (dispositivo nuevo conectándose de forma errática)
- Riesgo de baneo por comportamientospam-like

**Cómo funciona correctamente:**
- La librería basada en Baileys ya emite `onQRUpdated` cuando el QR expira o necesita refresh
- El QR se regenera automáticamente de forma nativa
- Solo se debe eliminar sesión cuando el usuario explícitamente quiera desvincular el dispositivo

### 2. Confiar en el Manejo Nativo de Reconexión

**Qué hace la librería automáticamente:**
- Reconexión automática hasta 10 veces si se pierde conexión (excepto `loggedOut`)
- Refresh automático del QR cuando expira
- Mantiene estado de conexión (`connecting`, `open`, `close`)

**Qué NO hay que hacer:**
- No forzar reconexiones con timers
- No borrar sesión para "reiniciar" conexión
- No implementar lógica de retry manual

### 3. Persistencia de Sesión

**Comportamiento correcto:**
- Sesión se guarda en SQLite/Redis adapter
- Al reiniciar el script, la sesión se restaura automáticamente
- No requiere escanear QR nuevamente si la sesión está vigente

**Manejo de sesión ya existente:**
```javascript
try {
  await whatsapp.startSession(SESSION_ID, options);
} catch (error) {
  if (error.message.includes('already exists')) {
    // Sesión ya está activa, ignore
  } else {
    throw error;
  }
}
```

### 4. Mantener Proceso Vivo

**Incorrecto:**
```javascript
await new Promise(r => setTimeout(r, 300000)); // timeout arbitrario
```

**Correcto:**
```javascript
process.stdin.resume(); // mantiene proceso vivo indefinidamente
```

### 5. Callbacks Correctos

**En Constructor de WhatsApp:**
- `onConnecting`
- `onConnected`
- `onDisconnected`
- `onMessageReceived`
- `onMessageUpdated`

**En startSession:**
- `onQRUpdated` (se pasa en options de startSession, no en constructor)

```javascript
// CORRECTO
await whatsapp.startSession(SESSION_ID, {
  printQR: false,
  onQRUpdated: async (qr) => { /* guardar QR */ }
});

// INCORRECTO - onQRUpdated en constructor
const whatsapp = new WhatsApp({
  onQRUpdated: ... // esto no existe en el constructor
});
```

---

## Flujo Correcto de Conexión

```
1. Crear instancia WhatsApp con adapter (SQLiteAdapter o RedisAdapter)
2. Definir callbacks de conexión (onConnecting, onConnected, onDisconnected)
3. Llamar startSession() una sola vez
4. La librería maneja:
   - Si sesión existe → restaura conexión
   - Si QR expira → emite onQRUpdated con nuevo QR
   - Si pierde conexión → intenta reconectar automáticamente
5. Mantener proceso vivo con process.stdin.resume()
```

---

## Reglas para Futuros Agentes

### ⚠️ LECTURA OBLIGATORIA ANTES DE MODIFICAR CUALQUIER SCRIPT

**Antes de realizar cualquier cambio en scripts de WhatsApp, DEBES leer y comprender:**

```bash
cat /home/abc/Desktop/stg-work/files/implementaciones/ocio.hobbies.informatica.wa/DOCS/transcripcion-deepseek.md
```

Este archivo contiene:
- Análisis detallado de por qué NO usar `deleteSession()` para regenerar QR
- Validación contra el código fuente de la librería
- Criterios que se deben respetar y no destruir
- Flujo correcto de conexión según la librería

**No proceder con ningún cambio hasta no haber leído y comprendido ese documento.**

---

### Antes de Modificar Scripts de WhatsApp

1. **Verificar que no se llame `deleteSession()`** para resolver problemas de conexión o refresh de QR

2. **Confirmar que se usa `process.stdin.resume()`** en vez de timers arbitrarios para mantener proceso vivo

3. **Verificar que `onQRUpdated` esté en `startSession(options)`**, no en constructor de WhatsApp

4. **No implementar lógica de retry manual** - la librería ya maneja reconexiones

5. **Si se necesita "forzar" un nuevo QR**, no borrar sesión. Investigar primero si la librería ya lo maneja automáticamente

### Validaciones Obligatorias

- Si el cambio involucra `deleteSession`, pregúntese: ¿el usuario pidió explícitamente desvincular?
- Si hay timers tipo `setTimeout(XXX000)`, ¿es realmente necesario o es arbitrario?
- Si se redefine `onQRUpdated` en el constructor, corregir a que esté en `startSession`

### Checklist de Verificación

Antes de commit/cambiar cualquier script, verificar:

- [ ] **No hay `deleteSession()`** a menos que usuario explícitamente lo pida
- [ ] **No hay `setTimeout(XXX000)`** para mantener proceso vivo (usar `process.stdin.resume()`)
- [ ] **`onQRUpdated`** está en `startSession(options)`, no en constructor
- [ ] **No hay lógica de retry manual** - la librería maneja esto
- [ ] **Si hay timers**, ¿son necesarios o arbitrarios?

### Recursos de Referencia

- Repo: https://github.com/mimamch/wa-multi-session
- Basado en: Baileys (https://github.com/WhiskeySockets/Baileys)
- Fuente de verdad para comportamiento de sesión: `src/utils/wa-multi-session/Whatsapp/Whatsapp.ts`
- Transcripción del análisis: [DOCS/transcripcion-deepseek.md](./DOCS/transcripcion-deepseek.md)