declare const __LOCAL_EXAMPLES__: boolean;
export const localExamples = __LOCAL_EXAMPLES__ && ['127.0.0.1','localhost'].includes(location.hostname);
export const sample = (text: string) => localExamples ? text : '';

export async function examplePhoto(signal: AbortSignal) {
  const response = await fetch('assets/img/prop-mobility.jpg', {signal});
  if (!response.ok) return;
  const blob = await response.blob();
  if (!signal.aborted && blob.type === 'image/jpeg')
    return new File([blob], 'contoh-jalan.jpg', {type: blob.type});
}
