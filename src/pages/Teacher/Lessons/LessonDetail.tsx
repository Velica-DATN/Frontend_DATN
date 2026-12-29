import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import { RecordTable } from '../../../components/velica/RecordTable';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Popconfirm, Space, Tag, Typography, message } from 'antd';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { classService, questionService } from '../../../api/services';
import { DetailHeading } from '../../../components/velica/DetailHeading';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { QUESTION_TYPE_LABELS } from '../../../components/velica/QuestionView/QuestionView';
import type { Lesson, Question, QuestionLevel } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';

export const LessonDetail = () => {
  const { t: translateUI, tError } = useI18n();
  const navigate = useNavigate();
  const locationState = useLocation().state as { syllabusId?: string; fromSyllabusId?: string } | null;
  const syllabusId = locationState?.syllabusId;
  const fromSyllabusId = locationState?.fromSyllabusId;
  const { id } = useParams();
  const [lesson, setLesson] = useState<Lesson | null>();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [levels, setLevels] = useState<QuestionLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useLocalizedError();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (!id) { setLesson(null); return; }
      const [entry, bank, bloom] = await Promise.all([classService.getLessonById(id), questionService.getAll({ lessonId: id }), questionService.getLevels()]);
      setLesson(entry);
      setQuestions(bank);
      setLevels(bloom);
    } catch (cause) {
      setError(cause, "Không tải được bài giảng.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const unlink = async (questionId: string) => {
    try {
      await questionService.update(questionId, { lessonId: undefined, lessonTitle: undefined, cloId: undefined });
      message.success(translateUI("Đã gỡ câu hỏi khỏi bài giảng."));
      await load();
    } catch (cause) { message.error(tError(cause, "Không thể gỡ câu hỏi.")); }
  };
  const bankLink = ROUTE_PATHS.TEACHER.QUESTION_BANK + '?lessonId=' + encodeURIComponent(id ?? '');

  const backTarget = fromSyllabusId
    ? ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', fromSyllabusId)
    : ROUTE_PATHS.TEACHER.LESSONS + (syllabusId ? '?syllabusId=' + encodeURIComponent(syllabusId) : '');

  return <div className="animate-fade-in">
    <DetailHeading title={lesson?.title ?? translateUI("Chi tiết bài giảng")}
      parent={{ to: ROUTE_PATHS.TEACHER.LESSONS + (syllabusId ? '?syllabusId=' + encodeURIComponent(syllabusId) : ''), label: 'Bài giảng' }}
      returnTo={fromSyllabusId ? { to: backTarget, label: 'Quay lại chi tiết đề cương' } : undefined}
      metadata={lesson && <>
        <Tag>{translateUI("Bài") + " "}{lesson.orderIndex}</Tag>
        {lesson.syllabusName && <Typography.Text type="secondary">{lesson.syllabusName}</Typography.Text>}
        {lesson.cloIds?.map((clo) => <Tag key={clo} color="blue">{clo}</Tag>)}
      </>}
      actions={<Space wrap>
        <Button icon={<ArrowLeft size={15} aria-hidden />} onClick={() => navigate(backTarget)}>{translateUI("Quay lại")}</Button>
        {lesson && <>
          <Button onClick={() => navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', lesson.syllabusId))}>{translateUI("Xem đề cương")}</Button>
          <Button type="primary" onClick={() => navigate(bankLink)}>{translateUI("Mở ngân hàng câu hỏi")}</Button>
        </>}
      </Space>} />
    {error ? <Alert type="error" message={error} action={<Button size="small" onClick={() => void load()}>{translateUI("Thử lại")}</Button>} />
      : loading && !lesson ? <LoadingState label={translateUI("Đang tải bài giảng")} />
        : !lesson ? <Empty description={translateUI("Không tìm thấy bài giảng.")} /> : <Space direction="vertical" size="middle" className="w-100">
          {lesson.description && <Card size="small" title={translateUI("Mô tả bài giảng")}>
            <Typography.Paragraph className="mb-0">{lesson.description}</Typography.Paragraph>
          </Card>}
          {lesson.content && lesson.content !== lesson.description && <Card size="small" title={translateUI("Nội dung bài giảng")}>
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><MathRenderer content={lesson.content} /></div>
          </Card>}
          <Card size="small" title={translateUI('Câu hỏi liên kết · {count}', { count: questions.length })}>
            <RecordTable<Question> rowKey="id" dataSource={questions} loading={loading} scroll={{ x: 560 }} pagination={{ hideOnSinglePage: false }}
                locale={{ emptyText: translateUI('Bài giảng chưa có câu hỏi liên kết.') }} columns={[
                  { title: 'Câu hỏi', render: (_, question) => <Button type="link" className="p-0 text-start"
                    style={{ height: 'auto', whiteSpace: 'normal' }} onClick={() => navigate(bankLink + '&questionId=' + encodeURIComponent(question.id))}>
                    <MathRenderer content={question.content} />
                  </Button> },
                  { title: 'Loại câu', width: 112, render: (_, question) => translateUI(QUESTION_TYPE_LABELS[question.type]) },
                  { title: 'Bloom', width: 108, render: (_, question) => levels.find((level) => level.levelKey === question.difficulty)?.name ?? question.difficulty },
                  { title: 'Thao tác', width: 92, align: 'right', render: (_, question) => <Popconfirm icon={null} title={translateUI("Gỡ liên kết với bài giảng?")}
                    description={translateUI("Câu hỏi vẫn nằm trong ngân hàng.")} onConfirm={() => unlink(question.id)} okText={translateUI("Gỡ")} cancelText={translateUI("Hủy")}>
                    <Button type="text" danger aria-label={translateUI("Gỡ liên kết")} icon={<Trash2 size={15} />} />
                  </Popconfirm> },
                ]} />
          </Card>
        </Space>}
  </div>;
};
