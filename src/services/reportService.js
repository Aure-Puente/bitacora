import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { reportFileName, reportHtml } from '../utils/report';

// Arma el PDF del resumen de gastos y abre el menú para compartirlo o guardarlo.
export async function exportReport(data) {
  const { uri } = await Print.printToFileAsync({ html: reportHtml({ ...data, generatedAt: new Date() }) });
  // Con un nombre que se entienda al compartirlo.
  const folder = new Directory(Paths.cache, 'bitacora');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const target = new File(folder, reportFileName(data.trip));
  await new File(uri).move(target, { overwrite: true });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este celular no permite compartir archivos.');
  await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: data.trip.name });
}
