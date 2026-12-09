import { checkImageSignature } from '../../domain/imageFiles';

export async function mockImageFile(file: File) {
  await checkImageSignature(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    parts.push(String.fromCharCode(...bytes.subarray(offset, offset + 16384)));
  }
  return `data:${file.type};base64,${btoa(parts.join(''))}`;
}
