import React, { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Select,
  Input,
  Button,
  message,
  Typography,
  Tag,
  Divider,
} from 'antd';
import { Send, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Submission, GradeAppeal } from '../../../interfaces/velica.interfaces';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Text, Paragraph } = Typography;
const { TextArea } = Input;

export interface GradeAppealModalProps {
  open: boolean;
  onClose: () => void;
  preselectedAssessmentId?: string;
  preselectedQuestionId?: string; // Optional/legacy
  onSuccess?: (newAppeal: GradeAppeal) => void;
}

export const GradeAppealModal: React.FC<GradeAppealModalProps> = ({
  open,
  onClose,
  preselectedAssessmentId,
  onSuccess,
}) => {
  const { t, i18n } = useTranslation();
  const [form] = Form.useForm();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedSubId, setSelectedSubId] = useState<string | undefined>(preselectedAssessmentId);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const loadSubmissions = async () => {
        setLoading(true);
        const allSubs = await mockService.getSubmissions();
        const currentUser = mockService.getCurrentUser();
        const studentSubs = allSubs.filter(
          (s) => s.studentId === currentUser.id || s.studentName === currentUser.fullName || true
        );
        setSubmissions(studentSubs);

        const initialSub = preselectedAssessmentId
          ? studentSubs.find((s) => s.assessmentId === preselectedAssessmentId || s.id === preselectedAssessmentId)
          : studentSubs[0];

        if (initialSub) {
          setSelectedSubId(initialSub.id);
          form.setFieldsValue({
            submissionId: initialSub.id,
            reason: '',
          });
        }
        setLoading(false);
      };

      loadSubmissions();
    } else {
      form.resetFields();
    }
  }, [open, preselectedAssessmentId, form]);

  const activeSubmission = submissions.find((s) => s.id === selectedSubId);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (!activeSubmission) return;

      const trimmedReason = values.reason?.trim() || '';
      if (trimmedReason.length < 10) {
        message.error(t('components.gradeAppealModal.minReasonError'));
        return;
      }

      setSubmitting(true);

      // UC77: Check if classroom gradebook is locked
      const classId = activeSubmission.classId || 'cls-101';
      const gbConfig = await mockService.getGradebookConfig(classId);
      if (gbConfig.isLocked) {
        message.error(t('gradebook.lockedBanner'));
        setSubmitting(false);
        return;
      }

      // UC77: Check 72-hour submission window from official publication
      const asm = await mockService.getAssessmentById(activeSubmission.assessmentId);
      if (asm?.officialPublishedAt) {
        const diffHours = (Date.now() - new Date(asm.officialPublishedAt).getTime()) / (1000 * 60 * 60);
        if (diffHours > 72) {
          message.error(t('components.gradeAppealModal.expired72hError'));
          setSubmitting(false);
          return;
        }
      }

      // Business Rule: Check for duplicate pending appeal on the same submission
      const existingAppeals = await mockService.getAppeals();
      const hasPendingAppeal = existingAppeals.some(
        (a) => a.submissionId === activeSubmission.id && a.status === 'PENDING'
      );

      if (hasPendingAppeal) {
        notifyError(t('components.gradeAppealModal.duplicatePendingError'));
        setSubmitting(false);
        return;
      }

      const currentUser = mockService.getCurrentUser();

      const newAppeal = await mockService.createAppeal({
        submissionId: activeSubmission.id,
        assessmentId: activeSubmission.assessmentId,
        assessmentTitle: activeSubmission.assessmentTitle,
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        currentScore: activeSubmission.score ?? 0,
        maxPoints: activeSubmission.maxScore ?? 10,
        reason: trimmedReason,
      });

      notifySuccess(t('components.gradeAppealModal.submitSuccess'));
      setSubmitting(false);
      onClose();
      if (onSuccess) {
        onSuccess(newAppeal);
      }
    } catch (err) {
      setSubmitting(false);
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('components.gradeAppealModal.submitError'));
    }
  };

  return (
    <Modal
      title={<span className="font-bold text-base">{t('components.gradeAppealModal.modalTitle')}</span>}
      open={open}
      onCancel={onClose}
      centered
      destroyOnClose
      width={580}
      footer={[
        <Button key="cancel" onClick={onClose}>
          {t('components.gradeAppealModal.cancelBtn')}
        </Button>,
        <Button
          key="submit"
          type="primary"
          icon={<Send size={14} />}
          loading={submitting}
          onClick={handleSubmit}
          className="velica-btn-primary"
        >
          {t('components.gradeAppealModal.submitBtn')}
        </Button>,
      ]}
    >
      <div className="py-2">
        <Paragraph className="text-xs text-muted-color mb-3">
          {t('components.gradeAppealModal.intro')}
        </Paragraph>

        <Form form={form} layout="vertical">
          <Form.Item
            name="submissionId"
            label={<span className="font-semibold text-xs">{t('components.gradeAppealModal.selectLabel')}</span>}
            rules={[{ required: true, message: t('components.gradeAppealModal.selectRequired') }]}
          >
            <Select
              placeholder={t('components.gradeAppealModal.selectPlaceholder')}
              loading={loading}
              onChange={(subId) => {
                setSelectedSubId(subId);
              }}
              options={submissions.map((sub) => ({
                value: sub.id,
                label: (
                  <div className="d-flex items-center justify-between">
                    <span className="font-medium">{sub.assessmentTitle}</span>
                    <span className="text-xs text-muted-color">({sub.score ?? '—'}/{sub.maxScore}{t('common.pointsUnit')})</span>
                  </div>
                ),
              }))}
            />
          </Form.Item>

          {/* Exam Info Card */}
          {activeSubmission && (
            <div className="p-3 bg-light border rounded-3 mb-3">
              <div className="d-flex items-center gap-1.5 mb-1.5">
                <FileText size={15} className="text-brand-color" />
                <span className="font-bold text-xs text-primary-color">
                  {activeSubmission.assessmentTitle}
                </span>
              </div>

              <div className="d-flex items-center justify-between pt-2 border-top text-xs flex-wrap gap-2">
                <div>
                  <span className="text-muted-color">{t('components.gradeAppealModal.scoreLabel')} </span>
                  <strong className="text-brand-color fs-15">
                    {activeSubmission.score ?? 0} / {activeSubmission.maxScore} {t('common.pointsUnit')}
                  </strong>
                </div>
                {activeSubmission.submittedAt && (
                  <div className="text-muted-color text-2xs">
                    {t('components.gradeAppealModal.submittedAt')} {new Date(activeSubmission.submittedAt).toLocaleString(i18n.language === 'en' ? 'en-US' : 'vi-VN')}
                  </div>
                )}
              </div>
            </div>
          )}

          <Form.Item
            name="reason"
            label={<span className="font-semibold text-xs">{t('components.gradeAppealModal.reasonLabel')}</span>}
            rules={[
              { required: true, message: t('components.gradeAppealModal.reasonRequired') },
              { min: 10, message: t('components.gradeAppealModal.reasonMin') },
            ]}
          >
            <TextArea
              rows={5}
              placeholder={t('components.gradeAppealModal.reasonPlaceholder')}
            />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
};
