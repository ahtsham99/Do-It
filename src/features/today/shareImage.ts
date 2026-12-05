import * as Sharing from 'expo-sharing';

/** Native: share a captured image file with the system share sheet. */
export async function shareImage(uri: string, _name: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('unavailable');
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
