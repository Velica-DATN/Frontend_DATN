import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ConnectionIndicatorProps {
  status: 'ONLINE' | 'OFFLINE' | 'RECONNECTING';
}

export const ConnectionIndicator: React.FC<ConnectionIndicatorProps> = ({ status }) => {
  const { t } = useTranslation();
  const configs = {
    ONLINE: {
      label: t('components.connection.online'),
      className: 'velica-conn-online',
      icon: <Wifi size={14} />,
    },
    OFFLINE: {
      label: t('components.connection.offline'),
      className: 'velica-conn-offline',
      icon: <WifiOff size={14} />,
    },
    RECONNECTING: {
      label: t('components.connection.reconnecting'),
      className: 'velica-conn-reconnecting',
      icon: <Wifi size={14} />,
    },
  };

  const current = configs[status] || configs.ONLINE;

  return (
    <div className={`velica-conn-badge ${current.className}`}>
      {current.icon}
      <span>{current.label}</span>
    </div>
  );
};
