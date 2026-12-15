import { APP_CONFIG } from '../../config/env';
import { MediaUploadResult } from '../contracts';
import { httpClient } from '../httpClient';
import { mockImageFile } from '../mocks/mockImageFile';

export const mediaService = {
  async uploadImage(file: File): Promise<MediaUploadResult> {
    if (APP_CONFIG.apiMode === 'http') {
      const formData = new FormData();
      formData.append('file', file);
      return httpClient.upload<MediaUploadResult>('/media/images', formData);
    }

    const url = await mockImageFile(file);
    return {
      url,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    };
  },
};
