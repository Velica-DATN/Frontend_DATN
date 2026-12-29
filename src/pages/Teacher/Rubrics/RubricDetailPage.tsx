import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { RubricMatrix } from '../../../components/velica/RubricMatrix';
import { LoadingState } from '../../../components/velica/LoadingState';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Popconfirm, Space, Tag, Typography, message } from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { questionService } from '../../../api/services';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import type { Rubric } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

export const RubricDetailPage = () => {
  const { t: translateUI, tError } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [rubric, setRubric] = useState<Rubric | null>();
  const [error, setError] = useLocalizedError();
  const [retry, setRetry] = useState(0);
  const backTo = ROUTE_PATHS.TEACHER.RUBRICS;

  useEffect(() => {
    let active = true;
    setRubric(undefined);
    setError('');
    if (!id) { setRubric(null); return; }
    void questionService.getRubricById(id).then((result) => { if (active) setRubric(result); })
      .catch((cause) => { if (active) setError(cause, "Không tải được rubric."); });
    return () => { active = false; };
  }, [id, retry]);

  const remove = async () => {
    if (!rubric) return;
    try {
      await questionService.deleteRubric(rubric.id);
      message.success(translateUI("Đã xóa rubric."));
      navigate(backTo);
    } catch (cause) { message.error(tError(cause, "Không thể xóa rubric.")); }
  };

  const criteria = rubric?.criteria ?? [];
  return <div className="animate-fade-in">
    <DetailHeading title={rubric?.title ?? translateUI("Chi tiết rubric")} parent={{ to: backTo, label: 'Rubric' }}
      metadata={rubric && <>
        <Tag>{criteria.length} {translateUI("tiêu chí")}</Tag>
        <Typography.Text type="secondary">
          {rubric.totalMaxScore ?? criteria.reduce((sum, entry) => sum + entry.maxPoints, 0)} {translateUI("điểm tối đa")}
        </Typography.Text>
      </>}
      actions={<Space wrap>
        <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => navigate(backTo)}>{translateUI("Quay lại")}</Button>
        {rubric && <>
          <Button type="primary" onClick={() => navigate(ROUTE_PATHS.TEACHER.RUBRICS_EDIT.replace(':id', rubric.id))}>{translateUI("Chỉnh sửa")}</Button>
          <Popconfirm icon={null} title={translateUI("Xóa rubric này?")} onConfirm={remove} okText={translateUI("Xóa")} cancelText={translateUI("Hủy")} okButtonProps={{ danger: true }}>
            <Button danger>{translateUI("Xóa")}</Button>
          </Popconfirm>
        </>}
      </Space>} />
    {error ? <Alert type="error" message={error} action={<Button size="small" onClick={() => setRetry((key) => key + 1)}>{translateUI("Thử lại")}</Button>} />
      : rubric === undefined ? <LoadingState label={translateUI("Đang tải rubric")} />
        : rubric === null ? <Empty description={translateUI("Không tìm thấy rubric.")} /> :
          <Space direction="vertical" size="middle" className="w-100">
            {rubric.description && <Card size="small" className="velica-reading-panel" title={<h2>{translateUI("Mô tả")}</h2>}>
              <Typography.Paragraph className="mb-0">{rubric.description}</Typography.Paragraph>
            </Card>}
            <RubricMatrix criteria={criteria} />
          </Space>}
  </div>;
};
