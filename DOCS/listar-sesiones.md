# Listar Sesiones

## Obtener todos los IDs de sesión

```javascript
const sessions = await whatsapp.getSessionsIds();
console.log(sessions);  // ['sesion1', 'sesion2', ...]
```

---

## Obtener datos de una sesión específica

```javascript
const session = await whatsapp.getSessionById("mi_sesion");

if (session) {
  console.log('Session ID:', session.sock?.user?.id);
  console.log('Connected:', session.sock?.user?.name);
}
```

## Cargar sesiones desde storage

```javascript
// Al iniciar WhatsApp, carga sesiones guardadas automáticamente
const whatsapp = new Whatsapp({
  adapter: new SQLiteAdapter(),
  onConnected: (sid) => console.log(`${sid} conectada`),
});

// Las sesiones guardadas se cargan automáticamente
// Llamar después de crear la instancia
const ids = await whatsapp.loadSessionsFromStorage();
console.log('Sesiones cargadas:', ids);
```