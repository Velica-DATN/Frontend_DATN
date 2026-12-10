import { useEffect, useState } from 'react';
import { Alert, Button, Space, Typography, Upload } from 'antd';
import { IMAGE_ACCEPT, IMAGE_FILE_HINT, validateImageFile } from '../../domain/imageFiles';
import { useI18n, useLocalizedError } from '../../i18n/I18n';

interface Props {
  label: string;
  current?: { src: string; name?: string };
  value?: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

export function useImageFilePreview(value?: File | null) {
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    if (!value) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);
  return preview;
}

export function ImageFileField({ label, current, value, onChange, disabled }: Props) {
  const { t } = useI18n();
  const preview = useImageFilePreview(value);
  const [error, setError] = useLocalizedError();

  const src = value ? preview : value === null ? undefined : current?.src;
  const name = value?.name ?? current?.name ?? label;

  return <Space direction="vertical" size="small" className="w-100">
    <Typography.Text strong>{label}</Typography.Text>
    {src && <img src={src} alt={label} style={{ display: 'block', width: 'min(100%, 260px)', maxHeight: 150, objectFit: 'contain', objectPosition: 'left' }} />}
    {src && <Typography.Text>{name}</Typography.Text>}
    <Space wrap>
      <Upload accept={IMAGE_ACCEPT} disabled={disabled} showUploadList={false} beforeUpload={(file) => {
        try {
          validateImageFile(file);
          setError('');
          onChange(file);
        } catch (cause) {
          setError(cause, "Không đọc được tệp ảnh.");
        }
        return Upload.LIST_IGNORE;
      }}><Button disabled={disabled}>{t(src ? 'Đổi ảnh' : 'Tải tệp ảnh')}</Button></Upload>
      {src && <Button type="link" danger disabled={disabled} onClick={() => { setError(''); onChange(null); }}>{t('Gỡ ảnh')}</Button>}
    </Space>
    <Typography.Text type="secondary">{t(IMAGE_FILE_HINT)}</Typography.Text>
    {error && <Alert type="error" message={t(error)} />}
  </Space>;
}
