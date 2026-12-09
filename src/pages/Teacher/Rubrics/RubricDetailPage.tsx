import { useEffect, useState } from 'react';
import { Alert, Button, Card, Collapse, Empty, List, Popconfirm, Space, Spin, Tag, Typography, message } from 'antd';
import { Edit3 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { questionService } from '../../../api/services';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import type { Rubric } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

export const RubricDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [rubric, setRubric] = useState<Rubric | null>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const backTo = ROUTE_PATHS.TEACHER.RUBRICS;

  useEffect(() => {
    let active = true;
    setRubric(undefined);
    setError('');
    if (!id) { setRubric(null); return; }
    void questionService.getRubricById(id).then((result) => { if (active) setRubric(result); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Không tải được rubric.'); });
    return () => { active = false; };
  }, [id, retry]);

  const remove = async () => {
    if (!rubric) return;
    try {
      await questionService.deleteRubric(rubric.id);
      message.success('Đã xóa rubric.');
      navigate(backTo);
    } catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể xóa rubric.'); }
  };

  const criteria = rubric?.criteria ?? [];
  return <div className="animate-fade-in">
    <DetailHeading title={rubric?.title ?? 'Chi tiết rubric'} backTo={backTo} backLabel="Về danh sách rubric"
      metadata={rubric && <>
        <Tag>{criteria.length} tiêu chí</Tag>
        <Typography.Text type="secondary">
          {rubric.totalMaxScore ?? criteria.reduce((sum, entry) => sum + entry.maxPoints, 0)} điểm tối đa
        </Typography.Text>
      </>}
      actions={rubric && <>
        <Button type="primary" icon={<Edit3 size={15} />} onClick={() => navigate(ROUTE_PATHS.TEACHER.RUBRICS_EDIT.replace(':id', rubric.id))}>Chỉnh sửa</Button>
        <Popconfirm title="Xóa rubric này?" onConfirm={remove} okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }}>
          <Button danger>Xóa</Button>
        </Popconfirm>
      </>} />
    {error ? <Alert type="error" showIcon message={error} action={<Button size="small" onClick={() => setRetry((key) => key + 1)}>Thử lại</Button>} />
      : rubric === undefined ? <Spin aria-label="Đang tải rubric" />
        : rubric === null ? <Empty description="Không tìm thấy rubric." /> :
          <Space direction="vertical" size="middle" className="w-100">
            {rubric.description && <Card size="small" title="Mô tả"><Typography.Paragraph className="mb-0">{rubric.description}</Typography.Paragraph></Card>}
            <Card size="small" title="Tiêu chí chấm">
              {criteria.length ? <Collapse defaultActiveKey={[criteria[0].id]} items={criteria.map((criterion) => ({
                key: criterion.id,
                label: <Space wrap><Typography.Text strong>{criterion.title || criterion.name}</Typography.Text>
                  <Tag color="blue">{criterion.maxPoints} điểm</Tag>
                  {criterion.weightPercent !== undefined && <Tag>{criterion.weightPercent}% trọng số</Tag>}</Space>,
                children: <List dataSource={criterion.levels ?? []} locale={{ emptyText: 'Chưa có mức điểm.' }}
                  renderItem={(level) => <List.Item>
                    <List.Item.Meta title={level.label} description={level.description} />
                    <Tag>{level.score} điểm</Tag>
                  </List.Item>} />,
              }))} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có tiêu chí chấm." />}
            </Card>
          </Space>}
  </div>;
};
