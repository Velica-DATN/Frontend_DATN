import React from 'react';
import { ConfigProvider, message } from 'antd';
import viVN from 'antd/locale/vi_VN';
import enUS from 'antd/locale/en_US';
import { useI18n } from './i18n/I18n';
import { AppRouter } from './router/AppRouter';

message.config({
  top: 16,
  duration: 3,
  maxCount: 3,
});

export const App: React.FC = () => {
  const { language } = useI18n();
  return (
    <ConfigProvider
      locale={language === 'en' ? enUS : viVN}
      theme={{
        token: {
          colorPrimary: '#176B87',
          colorPrimaryHover: '#12566D',
          colorPrimaryActive: '#102A43',
          colorSuccess: '#24745F',
          colorWarning: '#936023',
          colorError: '#AF4353',
          colorInfo: '#356B9B',
          colorTextBase: '#102A43',
          colorTextSecondary: '#475467',
          colorTextPlaceholder: '#64748b',
          colorBgLayout: '#FFFFFF',
          colorBgContainer: '#FFFFFF',
          colorBorder: '#EAECF0',
          controlHeight: 36,
          controlHeightSM: 32,
          controlHeightLG: 44,
          borderRadius: 8,
          borderRadiusLG: 10,
          borderRadiusSM: 6,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontSize: 14,
        },
        components: {
          Button: {
            fontWeight: 600,
            contentFontSize: 14,
            contentFontSizeSM: 13,
            contentFontSizeLG: 15,
            paddingInline: 14,
            paddingInlineSM: 10,
            paddingInlineLG: 18,
            primaryShadow: 'none',
            defaultShadow: 'none',
          },
          Table: {
            headerBg: '#10243B',
            headerColor: '#F5F8FC',
            headerSplitColor: '#294561',
            headerSortActiveBg: '#1B3652',
            headerSortHoverBg: '#1B3652',
            fixedHeaderSortActiveBg: '#1B3652',
            borderColor: '#D8E0E9',
            rowHoverBg: '#F9FAFB',
            borderRadius: 10,
          },
          Card: {
            borderRadiusLG: 10,
          },
          Menu: {
            itemBorderRadius: 6,
            itemHoverBg: '#F2F4F7',
            itemSelectedBg: '#EBF4F6',
            itemSelectedColor: '#176B87',
          },
          Tabs: {
            itemColor: '#667085',
            itemHoverColor: '#102A43',
            itemSelectedColor: '#176B87',
            inkBarColor: '#176B87',
          },
          Tag: {
            borderRadiusSM: 4,
          },
        },
      }}
    >
      <AppRouter />
    </ConfigProvider>
  );
};
export default App;
