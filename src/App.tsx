import React from 'react';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import enUS from 'antd/locale/en_US';
import { useTranslation } from 'react-i18next';
import { AppRouter } from './router/AppRouter';

export const App: React.FC = () => {
  const { i18n } = useTranslation();
  const antdLocale = i18n.language === 'en' ? enUS : viVN;

  return (
    <ConfigProvider
      locale={antdLocale}
      theme={{
        token: {
          colorPrimary: '#0B63CE',
          colorPrimaryHover: '#0952B0',
          colorPrimaryActive: '#073F8A',
          colorSuccess: '#16A34A',
          colorWarning: '#F59E0B',
          colorError: '#EF4444',
          colorInfo: '#0B63CE',
          colorTextBase: '#0F294A',
          colorTextSecondary: '#475569',
          colorBgLayout: '#F3F6FA',
          colorBgContainer: '#FFFFFF',
          colorBorder: '#E2E8F0',
          borderRadius: 8,
          borderRadiusLG: 12,
          borderRadiusSM: 6,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontSize: 14,
        },
        components: {
          Button: {
            controlHeight: 36,
            borderRadius: 8,
            fontWeight: 500,
            primaryShadow: '0 2px 6px 0 rgba(11, 99, 206, 0.22)',
          },
          Table: {
            headerBg: '#0B63CE',
            headerColor: '#FFFFFF',
            headerSortActiveBg: '#0952B0',
            headerSortHoverBg: '#0952B0',
            borderColor: '#E2E8F0',
            rowHoverBg: '#EBF3FF',
            borderRadius: 12,
          },
          Card: {
            borderRadiusLG: 12,
          },
          Menu: {
            itemBorderRadius: 8,
            itemHoverBg: '#EBF3FF',
            itemHoverColor: '#0B63CE',
            itemActiveBg: '#DBEAFE',
            itemSelectedBg: '#0B63CE',
            itemSelectedColor: '#FFFFFF',
            subMenuItemSelectedColor: '#0B63CE',
          },
          Tabs: {
            itemColor: '#64748B',
            itemHoverColor: '#0B63CE',
            itemSelectedColor: '#0B63CE',
            inkBarColor: '#0B63CE',
          },
          Tag: {
            borderRadiusSM: 6,
          },
        },
      }}
    >
      <AppRouter />
    </ConfigProvider>
  );
};
export default App;
