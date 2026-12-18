declare const __LOCAL_EXAMPLES__: boolean;
export const localExamples = __LOCAL_EXAMPLES__ && ['127.0.0.1','localhost'].includes(location.hostname);
export const sample = (text: string) => localExamples ? text : '';

export async function examplePhoto(signal: AbortSignal) {
  const response = await fetch('assets/img/prop-mobility.webp', {signal});
  if (!response.ok) return;
  const blob = await response.blob();
  if (signal.aborted) return;
  if (blob.type === 'image/jpeg') {
    return new File([blob], 'contoh-jalan.jpg', {type: blob.type});
  }
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  ctx?.drawImage(bmp, 0, 0);
  bmp.close();
  const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!signal.aborted && jpeg) {
    return new File([jpeg], 'contoh-jalan.jpg', {type: 'image/jpeg'});
  }
}
