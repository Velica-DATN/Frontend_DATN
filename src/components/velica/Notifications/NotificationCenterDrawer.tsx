import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Drawer,
  List,
  Button,
  Tag,
  Space,
  Typography,
  Segmented,
  Empty,
  Modal,
  Form,
  Input,
  Select,
  message,
} from 'antd';
import { Bell, CheckCheck, Send, ExternalLink, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { SystemNotification } from '../../../interfaces/velica.interfaces';
import { ROLE } from '../../../constants/roleConstants';
import { NOTIFICATION_SCOPE_CATALOG } from '../../../constants/catalogConstants';

const { Text, Paragraph } = Typography;

interface NotificationCenterDrawerProps {
  open: boolean;
  onClose: () => void;
  onUnreadCountChange?: (count: number) => void;
}

export const NotificationCenterDrawer: React.FC<NotificationCenterDrawerProps> = ({
  open,
  onClose,
  onUnreadCountChange,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterMode, setFilterMode] = useState<'ALL' | 'UNREAD'>('ALL');
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [form] = Form.useForm();

  const currentUser = mockService.getCurrentUser();
  const currentRole = mockService.getCurrentRole();

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const all = await mockService.getNotifications();
      const scoped = all.filter((n) => {
        if (currentRole === ROLE.ADMIN) return true;
        if (n.recipientScope === 'ALL') return true;
        if (currentRole === ROLE.TEACHER && n.recipientScope === 'TEACHERS') return true;
        if (currentRole === ROLE.STUDENT && n.recipientScope === 'STUDENTS') return true;
        return false;
      });
      setNotifications(scoped);
      const unread = scoped.filter((n) => !(n.readByUserIds || []).includes(currentUser.id)).length;
      onUnreadCountChange?.(unread);
    } finally {
      setLoading(false);
    }
  }, [currentRole, currentUser.id, onUnreadCountChange]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, open]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !(n.readByUserIds || []).includes(currentUser.id)).length,
    [notifications, currentUser.id]
  );

  const visibleNotifications = useMemo(() => {
    if (filterMode === 'UNREAD') {
      return notifications.filter((n) => !(n.readByUserIds || []).includes(currentUser.id));
    }
    return notifications;
  }, [notifications, filterMode, currentUser.id]);

  const handleMarkRead = async (item: SystemNotification) => {
    const isRead = (item.readByUserIds || []).includes(currentUser.id);
    if (!isRead) {
      await mockService.markNotificationRead(item.id, currentUser.id);
      await loadNotifications();
    }
    if (item.targetUrl) {
      onClose();
      navigate(item.targetUrl);
    }
  };

  const handleMarkAllRead = async () => {
    await mockService.markAllNotificationsRead(currentUser.id);
    message.success(t('notifications.markedAllSuccess'));
    await loadNotifications();
  };

  const handleBroadcastSubmit = async () => {
    try {
      const values = await form.validateFields();
      await mockService.createNotification({
        title: values.title.trim(),
        message: values.message.trim(),
        recipientScope: values.recipientScope,
        sentBy: currentUser.fullName,
      });
      message.success(t('notifications.broadcastSuccess'));
      setBroadcastOpen(false);
      form.resetFields();
      await loadNotifications();
    } catch {
      // validation error
    }
  };

  return (
    <>
      <Drawer
        title={
          <div className="d-flex items-center justify-between gap-2">
            <div className="d-flex items-center gap-2">
              <Bell size={18} className="text-brand-color" />
              <span className="font-bold">{t('notifications.title')}</span>
              {unreadCount > 0 && (
                <Tag color="blue" className="m-0 text-xs">
                  {t('notifications.unreadCount', { count: unreadCount })}
                </Tag>
              )}
            </div>
          </div>
        }
        open={open}
        onClose={onClose}
        width={460}
        extra={
          <Space>
            {currentRole === ROLE.ADMIN && (
              <Button
                type="primary"
                size="small"
                icon={<Send size={13} />}
                onClick={() => {
                  form.setFieldsValue({ recipientScope: 'ALL' });
                  setBroadcastOpen(true);
                }}
                className="velica-btn-primary text-xs"
              >
                {t('notifications.broadcastBtn')}
              </Button>
            )}
            <Button
              size="small"
              icon={<CheckCheck size={14} />}
              disabled={unreadCount === 0}
              onClick={handleMarkAllRead}
            >
              {t('notifications.markAllRead')}
            </Button>
          </Space>
        }
      >
        <div className="mb-3 d-flex items-center justify-between">
          <Segmented
            size="small"
            value={filterMode}
            onChange={(val) => setFilterMode(val as 'ALL' | 'UNREAD')}
            options={[
              { label: t('notifications.filterAll'), value: 'ALL' },
              { label: t('notifications.filterUnread'), value: 'UNREAD' },
            ]}
          />
        </div>

        {visibleNotifications.length === 0 ? (
          <Empty description={t('notifications.empty')} className="py-5" />
        ) : (
          <List
            loading={loading}
            dataSource={visibleNotifications}
            renderItem={(item) => {
              const isRead = (item.readByUserIds || []).includes(currentUser.id);
              return (
                <List.Item
                  className={`p-3 mb-2 rounded-3 border cursor-pointer transition-colors ${
                    isRead ? 'bg-white border-slate-200' : 'bg-blue-50/40 border-blue-200'
                  }`}
                  onClick={() => handleMarkRead(item)}
                >
                  <div className="w-100">
                    <div className="d-flex items-start justify-between gap-2 mb-1">
                      <div className="d-flex items-center gap-1.5">
                        {!isRead && (
                          <span
                            className="rounded-circle d-inline-block flex-shrink-0"
                            style={{ width: 8, height: 8, backgroundColor: '#0B63CE' }}
                          />
                        )}
                        <Text strong className="text-sm text-primary-color">
                          {item.title}
                        </Text>
                      </div>
                      <Tag color="geekblue" className="m-0 text-2xs flex-shrink-0">
                        {t(`categories.notificationScopes.${item.recipientScope}`)}
                      </Tag>
                    </div>

                    <Paragraph className="text-xs text-secondary-color mb-2">
                      {item.message}
                    </Paragraph>

                    <div className="d-flex items-center justify-between text-2xs text-muted-color">
                      <span>
                        <Clock size={11} className="inline me-1" />
                        {new Date(item.createdAt).toLocaleString()} • {item.sentBy}
                      </span>
                      {item.targetUrl && (
                        <span className="text-brand-color font-medium d-inline-flex items-center gap-1">
                          {t('common.viewDetails')} <ExternalLink size={11} />
                        </span>
                      )}
                    </div>
                  </div>
                </List.Item>
              );
            }}
          />
        )}
      </Drawer>

      <Modal
        title={t('notifications.broadcastTitle')}
        open={broadcastOpen}
        onCancel={() => setBroadcastOpen(false)}
        onOk={handleBroadcastSubmit}
        centered
        okText={t('notifications.broadcastBtn')}
        cancelText={t('common.cancel')}
      >
        <Form form={form} layout="vertical" className="mt-3">
          <Form.Item
            name="recipientScope"
            label={t('notifications.recipientScope')}
            rules={[{ required: true }]}
          >
            <Select
              options={NOTIFICATION_SCOPE_CATALOG.map((opt) => ({
                value: opt.value,
                label: t(opt.labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('notifications.notifTitle')}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="message"
            label={t('notifications.notifContent')}
            rules={[{ required: true }]}
          >
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};
