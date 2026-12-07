import { notification, message } from 'antd';
import i18n from '../i18n';

notification.config({
  placement: 'topRight',
  top: 72,
  duration: 3.5,
  maxCount: 3,
});

message.config({
  top: 72,
  duration: 3,
  maxCount: 3,
});

export const notifySuccess = (description: string, title?: string) => {
  notification.success({
    message: title || i18n.t('notify.successTitle'),
    description,
    placement: 'topRight',
    duration: 3.5,
  });
};

export const notifyInfo = (description: string, title?: string) => {
  notification.info({
    message: title || i18n.t('common.details'),
    description,
    placement: 'topRight',
    duration: 3.5,
  });
};

export const notifyWarning = (description: string, title?: string) => {
  notification.warning({
    message: title || i18n.t('common.warning'),
    description,
    placement: 'topRight',
    duration: 4,
  });
};

export const notifyError = (errorOrMessage: unknown, fallback?: string, title?: string) => {
  const defaultFallback = fallback || i18n.t('notify.defaultError');
  const description =
    typeof errorOrMessage === 'string'
      ? errorOrMessage
      : errorOrMessage instanceof Error && errorOrMessage.message
      ? errorOrMessage.message
      : defaultFallback;

  notification.error({
    message: title || i18n.t('notify.errorTitle'),
    description,
    placement: 'topRight',
    duration: 4.5,
  });
};
