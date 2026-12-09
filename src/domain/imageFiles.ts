export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
export const IMAGE_FILE_HINT = 'PNG, JPG, WebP hoặc GIF · tối đa 5 MB';

export function validateImageFile(file: Blob) {
  if (!IMAGE_ACCEPT.split(',').includes(file.type)) throw new Error('Chọn tệp PNG, JPG, WebP hoặc GIF.');
  if (file.size === 0 || file.size > IMAGE_MAX_BYTES) throw new Error('Tệp ảnh phải có dữ liệu và không vượt quá 5 MB.');
}

export async function checkImageSignature(file: Blob) {
  validateImageFile(file);
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (signature: number[], offset = 0) => signature.every((value, index) => bytes[index + offset] === value);
  const supported = file.type === 'image/png' ? starts([137, 80, 78, 71, 13, 10, 26, 10]) :
    file.type === 'image/jpeg' ? starts([255, 216, 255]) :
      file.type === 'image/webp' ? starts([82, 73, 70, 70]) && starts([87, 69, 66, 80], 8) :
        starts([71, 73, 70, 56, 55, 97]) || starts([71, 73, 70, 56, 57, 97]);
  if (!supported) throw new Error('Nội dung tệp không khớp định dạng ảnh.');
}
