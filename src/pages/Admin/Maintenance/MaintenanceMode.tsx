import React, { useState } from 'react';
import { Card, Typography, Switch, Input, Button, message, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

const { Title, Text } = Typography;

export const MaintenanceMode: React.FC = () => {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(mockService.isMaintenanceMode());
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    t('pages.maintenance.defaultMsg')
  );

  const handleToggle = async (checked: boolean) => {
    await mockService.setMaintenanceMode(checked);
    setEnabled(checked);
    message.success(
      checked
        ? t('pages.maintenance.enableSuccess')
        : t('pages.maintenance.disableSuccess')
    );
  };

  const handleSaveMessage = () => {
    message.success(t('pages.maintenance.saveMsgSuccess'));
  };

  return (
    <div className="animate-fade-in velica-maintenance-wrapper">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.ADMIN.DASHBOARD}
        extra={
          enabled ? (
            <Tag color="error" className="velica-tag-pill m-0">
              {t('pages.maintenance.statusOn')}
            </Tag>
          ) : (
            <Tag color="success" className="velica-tag-pill m-0">
              {t('pages.maintenance.statusOff')}
            </Tag>
          )
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title">
            {t('pages.maintenance.title')}
          </Title>
        </div>
      </div>

      <Card bordered className="velica-card mb-4">
        <div
          className="d-flex items-center justify-between mb-4 p-3 rounded-3 border"
          style={{
            background: enabled ? '#FFF1F2' : '#F0FDF4',
            borderColor: enabled ? '#FECDD3' : '#BBF7D0',
          }}
        >
          <div className="d-flex items-center gap-3">
            <span className="velica-cell-title fs-16">
              {t('pages.maintenance.toggleTitle')}
            </span>
            <Tag color={enabled ? 'error' : 'success'} className="velica-tag-pill m-0">
              {enabled ? t('pages.maintenance.toggleOnTag') : t('pages.maintenance.toggleOffTag')}
            </Tag>
          </div>

          <Switch
            checked={enabled}
            onChange={handleToggle}
            className={enabled ? 'bg-danger' : undefined}
          />
        </div>

        <div>
          <Text strong className="d-block mb-2 text-primary-color">
            {t('pages.maintenance.msgLabel')}
          </Text>
          <Input.TextArea
            rows={4}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            className="velica-form-input mb-3"
          />

          <Button
            type="primary"
            onClick={handleSaveMessage}
            className="velica-btn-primary"
          >
            {t('pages.maintenance.saveMsgBtn')}
          </Button>
        </div>
      </Card>
    </div>
  );
};
