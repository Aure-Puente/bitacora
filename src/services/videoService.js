import { createVideoPlayer } from 'expo-video';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Saca la miniatura (el primer cuadro) de un video local y la guarda como JPEG.
// Devuelve { uri, width, height } o null si no se pudo (el video se sube igual).
export async function makePoster(uri) {
  const player = createVideoPlayer({ uri });
  try {
    const [frame] = await player.generateThumbnailsAsync([0.1], { maxWidth: 900, maxHeight: 900 });
    if (!frame) return null;
    const rendered = await ImageManipulator.manipulate(frame).renderAsync();
    const image = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
    return { uri: image.uri, width: frame.width, height: frame.height };
  } catch (e) {
    console.warn('No se pudo sacar la miniatura del video:', e);
    return null;
  } finally {
    player.release();
  }
}
