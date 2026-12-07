// Vibración corta al tocar (expo-haptics). Si el build instalado todavía no trae el módulo
// nativo (APK o development build viejos), no hace nada en vez de romper la app.
let Haptics = null;
try {
  Haptics = require('expo-haptics');
} catch (e) {
  Haptics = null;
}

// Un "tic" suave, como al girar una perilla: para cambiar de pestaña o elegir una opción.
export function tick() {
  if (!Haptics) return;
  Haptics.selectionAsync().catch(() => {});
}
