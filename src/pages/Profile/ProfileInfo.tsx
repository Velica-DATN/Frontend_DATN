import { useI18n } from "../../i18n/I18n";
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
import { Camera, UploadCloud } from 'lucide-react';
import { userService } from '../../api/services';
import { APP_CONFIG } from '../../config/env';
import { useAuth, useCurrentUser } from '../../context/AuthContext';
import { IMAGE_ACCEPT, IMAGE_FILE_HINT } from '../../domain/imageFiles';
import { ROLE } from '../../constants/roleConstants';
import { User } from '../../interfaces/velica.interfaces';

const { Title, Text } = Typography;
const { TextArea } = Input;
const { Option } = Select;

export const ProfileInfo: React.FC = () => {
  const { t: translateUI, tError } = useI18n();
  const { refreshSession } = useAuth();
  const sessionUser = useCurrentUser();
  const [form] = Form.useForm();
  const [currentUser, setCurrentUser] = useState<User>(() => sessionUser);
  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Sync form values with current user
  useEffect(() => {
    setCurrentUser(sessionUser);
    form.setFieldsValue({
      fullName: sessionUser.fullName,
      username: sessionUser.username,
      email: sessionUser.email,
      personalEmail: sessionUser.personalEmail || '',
      phoneNumber: sessionUser.phoneNumber || '',
      gender: sessionUser.gender || 'Nam',
      dob: sessionUser.dob || '',
      faculty: sessionUser.faculty || APP_CONFIG.defaultFaculty,
      department: sessionUser.department || '',
      major: sessionUser.major || '',
      academicTitle: sessionUser.academicTitle || '',
      position: sessionUser.position || '',
      status: sessionUser.status || 'Hoạt động',
      bio: sessionUser.bio || '',
      lastLogin: sessionUser.lastLogin || '',
    });
  }, [form, sessionUser]);

  // Handle save changes
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const trimmedName = values.fullName?.trim();
      if (!trimmedName) {
        message.error(translateUI("Họ và tên không được để trống!"));
        return;
      }

      setLoading(true);

      const updated = await userService.updateUser(currentUser.id, {
        fullName: trimmedName,
        phoneNumber: values.phoneNumber?.trim(),
        personalEmail: values.personalEmail?.trim(),
        gender: values.gender,
        dob: values.dob,
        bio: values.bio,
      });

      if (updated) {
        setCurrentUser(updated);
        await refreshSession();
      }

      setLoading(false);
      setIsEditing(false);
      message.success(translateUI("Cập nhật thông tin hồ sơ cá nhân thành công!"));
    } catch {
      // Form validation error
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
    message.info(translateUI("Đã hủy thay đổi."));
  };

  const saveAvatar = async (file: File | null) => {
    setAvatarLoading(true);
    try {
      setCurrentUser(await userService.updateAvatar(currentUser.id, file));
      await refreshSession();
      message.success(file ? translateUI("Đã cập nhật ảnh đại diện.") : translateUI("Đã gỡ ảnh đại diện."));
    } catch (cause) {
      message.error(tError(cause, "Không thể cập nhật ảnh đại diện."));
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void saveAvatar(file);
  };
  const role = currentUser.role;

  return (
    <div className="velica-profile-wrapper animate-fade-in pb-5">
      {/* Header Title & Actions */}
      <div className="mb-4 d-flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="velica-page-title m-0">
            {translateUI("Hồ Sơ Thông Tin Cá Nhân")}
          </h1>
        </div>

        {/* Action Button: Chỉnh sửa vs Lưu / Hủy */}
        <div>
          {!isEditing ? (
            <Button
              type="primary"
              onClick={() => setIsEditing(true)}
              className="velica-btn-primary"
            >{translateUI("Chỉnh sửa")}</Button>
          ) : (
            <Space>
              <Button onClick={handleCancelEdit}>{translateUI("Hủy thay đổi")}</Button>
              <Button
                type="primary"
                loading={loading}
                onClick={handleSave}
                className="velica-btn-primary"
              >{translateUI("Lưu thay đổi")}</Button>
            </Space>
          )}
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
              accept={IMAGE_ACCEPT}
              disabled={avatarLoading}
              style={{ display: 'none' }}
              onChange={handleAvatarChange}
            />

            <button
              type="button"
              aria-label={translateUI("Tải ảnh đại diện")}
              title={IMAGE_FILE_HINT}
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarLoading}
              className="position-absolute bottom-0 end-0 rounded-circle border-0 text-white d-flex items-center justify-center shadow-sm"
              style={{
                width: 28,
                height: 28,
                cursor: 'pointer',
                transform: 'translate(4px, 4px)',
                backgroundColor: '#2563EB',
                transition: 'all 0.2s ease',
              }}
            >
              <Camera size={14} />
            </button>
          </div>

          <div>
            <div className="d-flex items-center gap-2 flex-wrap mb-1">
              <Title level={4} className="m-0 fw-bold text-dark">
                {currentUser.fullName}
              </Title>

              {/* Role Specific Badges */}
              {role === ROLE.TEACHER && (
                <Tag className="velica-role-tag-teacher">{translateUI("Giảng viên")}</Tag>
              )}
              {role === ROLE.STUDENT && (
                <Tag className="velica-role-tag-student">{translateUI("Sinh viên")}</Tag>
              )}
              {role === ROLE.ADMIN && (
                <Tag className="velica-role-tag-admin">
                  Administrator
                </Tag>
              )}
            </div>

            <div className="d-flex items-center gap-2 flex-wrap text-muted-color text-xs mb-1.5">
              <span className="fw-medium font-mono">@{currentUser.username}</span>
              <span>•</span>
              <span>{currentUser.email}</span>
              {currentUser.status && (
                <>
                  <span>•</span>
                  <Tag color="success" className="m-0 text-xs">
                    {currentUser.status}
                  </Tag>
                </>
              )}
            </div>

            <Text type="secondary" className="text-xs">
              {currentUser.bio || translateUI("Hồ sơ người dùng cá nhân trên hệ thống khảo thí Velica")}
            </Text>

            {isEditing && (
              <div className="d-flex items-center gap-2 mt-2">
                <Button
                  size="small"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarLoading}
                  className="text-xs"
                >
                  {translateUI("Tải ảnh đại diện mới")}
                </Button>
                {currentUser.avatarUrl && (
                  <Button
                    size="small"
                    danger
                    type="text"
                    disabled={avatarLoading}
                    onClick={() => void saveAvatar(null)}
                    className="text-xs p-0 h-auto"
                  >
                    {translateUI("Gỡ ảnh đại diện")}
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
            <div>
              <span className="fw-bold text-dark fs-6">{translateUI("Thông Tin Cá Nhân & Liên Hệ")}</span>
              <div className="text-xs text-muted-color">
                {isEditing ? translateUI("Đang trong chế độ chỉnh sửa thông tin") : translateUI("Nhấn nút \"Chỉnh sửa\" phía trên để cập nhật")}
              </div>
            </div>
            <Tag color={isEditing ? 'processing' : 'default'} className="text-xs">
              {isEditing ? translateUI("Đang chỉnh sửa") : translateUI("Chỉ xem")}
            </Tag>
          </div>

          <Row gutter={24}>
            {/* Tên đăng nhập & Email hệ thống (Read-only) */}
            <Col xs={24} sm={12}>
              <Form.Item label={translateUI("Tên đăng nhập (Username)")} name="username">
                <Input disabled className="velica-profile-input velica-profile-input-readonly font-mono" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item label={translateUI("Email tài khoản hệ thống")} name="email">
                <Input disabled className="velica-profile-input velica-profile-input-readonly font-mono" />
              </Form.Item>
            </Col>

            {/* Các trường thông tin cá nhân có thể chỉnh sửa */}
            <Col xs={24} sm={12}>
              <Form.Item
                name="fullName"
                label={translateUI("Họ và tên")}
                rules={[{ required: true, message: translateUI("Vui lòng nhập họ và tên") }]}
              >
                <Input
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder={translateUI("Nhập họ và tên đầy đủ...")}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="phoneNumber"
                label={translateUI("Số điện thoại di động")}
                rules={[
                  { required: true, message: translateUI("Vui lòng nhập số điện thoại") },
                  { pattern: /^(0|84)(3|5|7|8|9)[0-9]{8}$/, message: translateUI("Số điện thoại Việt Nam không hợp lệ (ví dụ: 0912345678)") },
                ]}
              >
                <Input
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder="0912345678"
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="personalEmail"
                label={translateUI("Email cá nhân / dự phòng")}
                rules={[{ type: 'email', message: translateUI("Địa chỉ email không hợp lệ") }]}
              >
                <Input
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder="vidu@gmail.com"
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={6}>
              <Form.Item name="gender" label={translateUI("Giới tính")}>
                <Select
                  disabled={!isEditing}
                  className="velica-profile-input"
                  placeholder={translateUI("Chọn giới tính")}
                >
                  <Option value="Nam">{translateUI("Nam")}</Option>
                  <Option value="Nữ">{translateUI("Nữ")}</Option>
                  <Option value="Khác">{translateUI("Khác")}</Option>
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={6}>
              <Form.Item name="dob" label={translateUI("Ngày sinh")}>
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
                label={translateUI("Giới thiệu bản thân / Tiểu sử")}
              >
                <TextArea
                  rows={3}
                  disabled={!isEditing}
                  className={`velica-profile-input ${!isEditing ? 'velica-profile-input-readonly' : ''}`}
                  placeholder={translateUI("Giới thiệu ngắn về sở thích, định hướng cá nhân và kỹ năng...")}
                />
              </Form.Item>
            </Col>
          </Row>
        </Card>
      </Form>
    </div>
  );
};
