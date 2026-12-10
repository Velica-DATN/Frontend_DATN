import { useI18n } from "../../../../i18n/I18n";
import React from 'react';
import { Button, Space } from 'antd';
import { useNavigate } from 'react-router-dom';
import { Assessment } from '../../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../../router/constants/routePaths';
import { ASSESSMENT_STATUS } from '../../../../constants/assessmentConstants';
import { ActionMenu, ActionMenuItem } from '../../../../components/velica/ActionMenu';

export const assessmentDetailPath = (assessment: Assessment, fromClass = false): string => {
  const base =
    assessment.status === ASSESSMENT_STATUS.DRAFT
      ? ROUTE_PATHS.TEACHER.ASSESSMENT_BUILDER_EDIT.replace(':id', assessment.id)
      : ROUTE_PATHS.TEACHER.ASSESSMENT_RESULTS.replace(':id', assessment.id);
  return fromClass ? `${base}?from=class` : base;
};

interface AssessmentRowActionsProps {
  assessment: Assessment;
  onDelete: () => void;
  onDuplicate?: () => void;
  onAudit?: () => void;
}

export const AssessmentRowActions: React.FC<AssessmentRowActionsProps> = ({
  assessment,
  onDelete,
  onDuplicate,
  onAudit,
}) => {
  const { t: translateUI } = useI18n();
  const navigate = useNavigate();

  const items: ActionMenuItem[] = [
    {
      key: 'view',
      label: assessment.status === ASSESSMENT_STATUS.DRAFT ? 'Chỉnh sửa đề' : 'Xem kết quả',
      onClick: () => navigate(assessmentDetailPath(assessment)),
    },
    ...(assessment.status !== ASSESSMENT_STATUS.DRAFT
      ? [
          {
            key: 'monitor',
            label: 'Giám sát phòng thi',
            onClick: () =>
              navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_MONITOR.replace(':id', assessment.id)),
          },
          {
            key: 'grading',
            label: 'Chấm bài',
            onClick: () =>
              navigate(ROUTE_PATHS.TEACHER.ASSESSMENT_GRADING.replace(':id', assessment.id)),
          },
        ]
      : []),
    ...(onDuplicate
      ? [
          {
            key: 'duplicate',
            label: 'Nhân bản đề thi',
            onClick: onDuplicate,
          },
        ]
      : []),
    ...(onAudit
      ? [
          {
            key: 'audit',
            label: 'Lịch sử thay đổi',
            onClick: onAudit,
          },
        ]
      : []),
    {
      key: 'delete',
      label: 'Xóa đề thi',
      danger: true,
      onClick: onDelete,
    },
  ];

  return (
    <Space size="small">
      <Button size="small" onClick={() => navigate(assessmentDetailPath(assessment))}>
        {assessment.status === ASSESSMENT_STATUS.DRAFT ? translateUI("Sửa") : 'Kết quả'}
      </Button>
      <ActionMenu compact label={translateUI("Thao tác cho {name}", { name: assessment.title })} items={items} />
    </Space>
  );
};
