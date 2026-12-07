import React, { useState, useEffect, useRef } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Row,
  Col,
  Avatar,
  message,
  Tag,
  Alert,
  Select,
  Space,
  Spin,
} from 'antd';
import { Camera, Trash2, UploadCloud } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../api/mocks/mockService';
import { ROLE } from '../../constants/roleConstants';
import { User } from '../../interfaces/velica.interfaces';
import { notifySuccess, notifyError } from '../../utils/notify';
import { PageBackBar } from '../../components/velica/PageBackBar/PageBackBar';

const { Title, Text } = Typography;
const { TextArea } = Input;
const { Option } = Select;

export const ProfileInfo: React.FC = () => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [currentUser, setCurrentUser] = useState<User>(() => mockService.getCurrentUser());
  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Sync form values with current user
  useEffect(() => {
    const user = mockService.getCurrentUser();
    setCurrentUser(user);
    form.setFieldsValue({
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      personalEmail: user.personalEmail || '',
      phoneNumber: user.phoneNumber || '',
      gender: user.gender || 'Nam',
      dob: user.dob || '',
      faculty: user.faculty || 'Khoa Công Nghệ Phần Mềm',
      department: user.department || '',
      major: user.major || '',
      academicTitle: user.academicTitle || '',
      position: user.position || '',
      status: user.status || 'Hoạt động',
      bio: user.bio || '',
      lastLogin: user.lastLogin || '',
    });
  }, [form]);

  // Handle save changes
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const trimmedName = values.fullName?.trim();
      if (!trimmedName) {
        message.error(t('pages.profile.fullNameRequired'));
        return;
      }

      setLoading(true);

      const updated = await mockService.updateUser(currentUser.id, {
        fullName: trimmedName,
        phoneNumber: values.phoneNumber?.trim(),
        personalEmail: values.personalEmail?.trim(),
        gender: values.gender,
        dob: values.dob,
        bio: values.bio,
      });

      if (updated) {
        setCurrentUser(updated);
      }

      setLoading(false);
      setIsEditing(false);
      notifySuccess(t('pages.profile.updateSuccess'));
    } catch (err) {
      setLoading(false);
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('pages.profile.updateError'));
    }
  };

  // Handle cancel editing
  const handleCancelEdit = () => {
    form.setFieldsValue({
      fullName: currentUser.fullName,
      phoneNumber: currentUser.phoneNumber || '',
      personalEmail: currentUser.personalEmail || '',
      gender: currentUser.gender || 'Nam',
      dob: currentUser.dob || '',
      bio: currentUser.bio || '',
    });
    setIsEditing(false);
    message.info(t('pages.profile.discardedInfo'));
  };

  // Handle Avatar Image Upload
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      message.error(t('pages.profile.invalidImageError'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      message.error(t('pages.profile.maxSizeError'));
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setAvatarLoading(true);
        try {
          const updated = await mockService.updateUser(currentUser.id, {
            avatarUrl: dataUrl,
          });
          if (updated) {
            setCurrentUser(updated);
          }
          notifySuccess(t('pages.profile.avatarSuccess'));
        } catch (err) {
          notifyError(err, t('pages.profile.avatarError'));
        } finally {
          setAvatarLoading(false);
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAvatar = async () => {
    setAvatarLoading(true);
    try {
      const updated = await mockService.updateUser(currentUser.id, {
        avatarUrl: '',
      });
      if (updated) {
        setCurrentUser(updated);
      }
      notifySuccess(t('pages.profile.avatarRemovedSuccess'));
    } catch (err) {
      notifyError(err, t('pages.profile.avatarRemovedError'));
    } finally {
      setAvatarLoading(false);
    }
  };

  const role = currentUser.role;

  return (
    <div className="velica-profile-wrapper animate-fade-in pb-5">
      <PageBackBar
        extra={
          !isEditing ? (
            <Button
              type="primary"
              onClick={() => setIsEditing(true)}
              className="velica-btn-primary"
            >
              {t('pages.profile.editBtn')}
            </Button>
          ) : (
            <Space>
              <Button onClick={handleCancelEdit}>
                {t('pages.profile.cancelEditBtn')}
              </Button>
              <Button
                type="primary"
                loading={loading}
                onClick={handleSave}
                className="velica-btn-primary"
              >
                {t('pages.profile.saveBtn')}
              </Button>
            </Space>
          )
        }
      />

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <Title level={4} className="velica-page-title m-0">
            {t('pages.profile.title')}
          </Title>
        </div>
      </div>

      {/* Hero Profile Overview Card */}
      <Card bordered className="velica-profile-hero-card mb-4">
        <div className="d-flex items-center gap-3.5 flex-wrap">
          {/* Avatar with Image Upload Trigger */}
          <div className="position-relative d-inline-block">
            <Spin spinning={avatarLoading}>
              <Avatar
                size={84}
                src={currentUser.avatarUrl}
                className="velica-profile-avatar shadow-sm border border-2 border-white"
              >
                {currentUser.fullName.split(' ').pop()?.[0] || 'U'}
              </Avatar>
            </Spin>

            <input
              type="file"
              ref={avatarInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleAvatarChange}
            />

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="position-absolute bottom-0 end-0 rounded-circle border-0 text-white d-flex items-center justify-center shadow-sm"
              style={{
                width: 28,
                height: 28,
                cursor: 'pointer',
                transform: 'translate(4px, 4px)',
                backgroundColor: '#0B63CE',
                transition: 'all 0.2s ease',
              }}
              title={t('pages.profile.uploadAvatarTooltip')}
              aria-label={t('pages.profile.uploadAvatarAria')}
            >
              <Camera size={14} />
            </button>
          </div>

          <div>
            <div className="d-flex items-center gap-2 flex-wrap mb-1">
              <Title level={4} className="m-0 fw-bold text-dark">
                {currentUser.fullName}
              </Title>

              {role && (
                <Tag className={role === ROLE.TEACHER ? 'velica-role-tag-teacher' : role === ROLE.STUDENT ? 'velica-role-tag-student' : 'velica-role-tag-admin'}>
                  {t(`roles.${role}`)}
                </Tag>
              )}
            </div>

            <div className="d-flex items-center gap-3 flex-wrap text-muted-color text-xs mb-1.5">
              <span className="fw-medium font-mono">@{currentUser.username}</span>
              <span>{currentUser.email}</span>
              {currentUser.status && (
                <Tag color="success" className="m-0 text-xs">
                  {currentUser.status}
                </Tag>
              )}
            </div>

            <Text type="secondary" className="text-xs">
              {currentUser.bio || t('pages.profile.defaultBio')}
            </Text>

            {isEditing && (
              <div className="d-flex items-center gap-2 mt-2">
                <Button
                  size="small"
                  icon={<Camera size={13} />}
                  onClick={() => avatarInputRef.current?.click()}
                  className="text-xs"
                >
                  {t('pages.profile.uploadNewAvatar')}
                </Button>
                {currentUser.avatarUrl && (
                  <Button
                    size="small"
                    danger
                    type="text"
                    icon={<Trash2 size={13} />}
                    onClick={handleRemoveAvatar}
                    className="text-xs p-0 h-auto"
                  >
                    {t('pages.profile.removeAvatar')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Main Profile Form: Purely Personal Information */}
      <Form form={form} layout="vertical" onFinish={handleSave}>
        <Card bordered className="velica-profile-card">
          <div className="velica-profile-card-header mb-4">
            <span className="fw-bold text-dark fs-6">{t('pages.profile.personalSectionTitle')}</span>
            <Tag color={isEditing ? 'processing' : 'default'} className="text-xs m-0">
              {isEditing ? t('pages.profile.editingTag') : t('pages.profile.viewOnlyTag')}
            </Tag>
          </div>

          <Row gutter={24}>
            <Col xs={24} sm={12}>
              <Form.Item label={t('pages.profile.usernameLabel')} name="username">
                <Input disabled className="velica-profile-input velica-profile-input-readonly font-mono" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item label={t('pages.profile.emailLabel')} name="email">
                <Input disabled className="velica-profile-input velica-profile-input-readonly font-mono" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="fullName"
                label={t('pages.profile.fullNameLabel')}
                rules={[{ required: true, message: t('pages.profile.fullNameMsg') }]}
              >
                <Input
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder={t('pages.profile.fullNamePlaceholder')}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="phoneNumber"
                label={t('pages.profile.phoneLabel')}
                rules={[
                  { required: true, message: t('pages.profile.phoneRequiredMsg') },
                  { pattern: /^(0|84)(3|5|7|8|9)[0-9]{8}$/, message: t('pages.profile.phonePatternMsg') },
                ]}
              >
                <Input
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder={t('pages.profile.phonePlaceholder')}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="personalEmail"
                label={t('pages.profile.personalEmailLabel')}
                rules={[{ type: 'email', message: t('pages.profile.emailInvalidMsg') }]}
              >
                <Input
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder={t('pages.profile.personalEmailPlaceholder')}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={6}>
              <Form.Item name="gender" label={t('pages.profile.genderLabel')}>
                <Select
                  disabled={!isEditing}
                  className="velica-profile-input"
                  placeholder={t('pages.profile.genderPlaceholder')}
                >
                  <Option value="Nam">{t('pages.profile.genderMale')}</Option>
                  <Option value="Nữ">{t('pages.profile.genderFemale')}</Option>
                  <Option value="Khác">{t('pages.profile.genderOther')}</Option>
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={6}>
              <Form.Item name="dob" label={t('pages.profile.dobLabel')}>
                <Input
                  type="date"
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                />
              </Form.Item>
            </Col>

            <Col xs={24}>
              <Form.Item
                name="bio"
                label={t('pages.profile.bioLabel')}
              >
                <TextArea
                  rows={3}
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder={t('pages.profile.bioPlaceholder')}
                />
              </Form.Item>
            </Col>
          </Row>
        </Card>
      </Form>
    </div>
  );
};
