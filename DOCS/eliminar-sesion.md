# Eliminar Sesión

## Código

```javascript
await whatsapp.deleteSession("mi_sesion");
```

## Notas

- Cierra la sesión gracefully (logout)
- Elimina credenciales del storage
- La sesión no se reconecta automáticamente después de esto

## Ejemplo completo

```javascript
async function eliminarSesion(sessionId) {
  try {
    await whatsapp.deleteSession(sessionId);
    console.log(`Sesión ${sessionId} eliminada`);
  } catch (error) {
    console.error('Error al eliminar:', error.message);
  }
}

eliminarSesion("mi_sesion");
```