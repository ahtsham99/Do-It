/** Web: share the image where the browser can (phones), otherwise download it. */
export async function shareImage(dataUri: string, name: string) {
  const blob = await (await fetch(dataUri)).blob();
  const file = new File([blob], name, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return;
    } catch (e) {
      // Closing the share sheet isn't an error.
      if ((e as Error)?.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = dataUri;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
