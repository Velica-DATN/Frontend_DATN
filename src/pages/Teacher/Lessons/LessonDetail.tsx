import React, { useState, useEffect, useCallback } from 'react';
import { Card, Typography, Button, Space, Tag, Popconfirm, Divider, Tooltip, Modal } from 'antd';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { ArrowLeft, Trash2, HelpCircle, BookOpen, ExternalLink } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Lesson, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Title, Text, Paragraph } = Typography;

export const LessonDetail: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [les, allQ] = await Promise.all([
      mockService.getLessonById(id || ''),
      mockService.getQuestions({ lessonId: id }),
    ]);
    setLesson(les);
    setQuestions(allQ);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Backlog Domain 2 Item 20: Remove Question from Lesson
  const handleRemoveQuestion = async (qId: string) => {
    try {
      await mockService.updateQuestion(qId, { lessonId: undefined, lessonTitle: undefined });
      notifySuccess(t('pages.lessonDetail.removeSuccess'));
      loadData();
    } catch (err) {
      notifyError(err, t('pages.lessonDetail.removeErr'));
    }
  };

  const questionColumns = [
    {
      title: t('common.stt'),
      key: 'stt',
      width: 65,
      align: 'center' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="font-semibold text-xs text-muted-color">
          #{(page - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: t('pages.lessonDetail.colContent'),
      dataIndex: 'content',
      key: 'content',
      render: (content: string, record: Question) => (
        <div className="max-w-440">
          <Tooltip title={content} placement="topLeft">
            <Text strong className="velica-cell-title d-block text-truncate">{content}</Text>
          </Tooltip>
          {record.options && (
            <div className="velica-cell-desc text-xs text-muted-color">
              {t('pages.lessonDetail.optionsCount', { count: record.options.length })}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('pages.lessonDetail.colType'),
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: string) => (
        <Tag color={type === QUESTION_TYPE.MCQ ? 'blue' : 'default'} className="velica-tag-pill m-0">
          {type === QUESTION_TYPE.MCQ ? t('pages.lessonDetail.typeMcq') : t('pages.lessonDetail.typeEssay')}
        </Tag>
      ),
    },
    {
      title: t('pages.lessonDetail.colLevel'),
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 100,
      render: (diff: string) => <Tag color="cyan" className="m-0">{diff}</Tag>,
    },
    {
      title: t('pages.lessonDetail.colPoints'),
      dataIndex: 'points',
      key: 'points',
      width: 80,
      align: 'center' as const,
      render: (points: number) => <span>{points} {t('common.pointsUnit')}</span>,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      align: 'right' as const,
      render: (_: unknown, record: Question) => (
        <Popconfirm
          title={t('pages.lessonDetail.removeConfirmTitle')}
          description={t('pages.lessonDetail.removeConfirmDesc')}
          onConfirm={() => handleRemoveQuestion(record.id)}
          okText={t('pages.lessonDetail.removeOk')}
          cancelText={t('common.cancel')}
          okButtonProps={{ danger: true }}
        >
          <Button type="text" danger size="small">
            {t('pages.lessonDetail.removeBtn')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar mb-3">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() =>
            navigate(
              lesson?.syllabusId
                ? `${ROUTE_PATHS.TEACHER.LESSONS}?syllabusId=${lesson.syllabusId}`
                : ROUTE_PATHS.TEACHER.LESSONS
            )
          }
          className="velica-back-btn"
        >
          {t('pages.lessonDetail.backBtn')}
        </Button>
      </div>

      {/* Category Header */}
      <Card
        bordered
        className="velica-card mb-4"
      >
        <div className="d-flex justify-between items-start flex-wrap gap-3">
          <div className="flex-1">
            <Space size={8} className="mb-2 flex-wrap">
              <Tag color="indigo" className="rounded-2 font-medium">{t('pages.lessonDetail.topicIndexTag', { index: lesson?.orderIndex || 1 })}</Tag>
              {lesson?.syllabusId && (
                <Tag
                  color="geekblue"
                  className="rounded-2 font-medium cursor-pointer"
                  onClick={() =>
                    navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', lesson.syllabusId))
                  }
                >
                  {t('pages.lessonDetail.syllabusTag')}: {lesson?.syllabusName || t('pages.lessonDetail.viewSyllabusBtn')} ↗
                </Tag>
              )}
              {(lesson?.cloIds && lesson.cloIds.length > 0 ? lesson.cloIds : ['CLO1']).map((clo) => (
                <Tag key={clo} color="blue" className="rounded-2 font-medium">
                  {clo}
                </Tag>
              ))}
            </Space>
            <Title level={4} className="velica-page-title mb-1">
              {lesson?.title}
            </Title>
            {lesson?.description ? (
              <Paragraph type="secondary" className="velica-page-desc mb-0">
                {lesson.description}
              </Paragraph>
            ) : null}
          </div>

          {lesson?.syllabusId && (
            <Button
              icon={<BookOpen size={14} />}
              onClick={() =>
                navigate(ROUTE_PATHS.TEACHER.SYLLABUS_DETAIL.replace(':id', lesson.syllabusId))
              }
              className="velica-btn-action text-xs"
            >
              {t('pages.lessonDetail.viewSyllabusBtn')}
            </Button>
          )}
        </div>
      </Card>

      {/* Associated Questions Table */}
      <Card
        title={
          <div className="d-flex items-center justify-between">
            <span className="font-bold text-sm text-primary-color">
              {t('pages.lessonDetail.questionsCardTitle', { count: questions.length })}
            </span>
            <Button
              type="primary"
              size="small"
              onClick={() => navigate(ROUTE_PATHS.TEACHER.QUESTION_BANK)}
              className="velica-btn-primary"
            >
              {t('pages.lessonDetail.manageQBankBtn')}
            </Button>
          </div>
        }
        bordered
        className="border shadow-xs"
      >
        <div className="velica-table-container">
          <Table
            dataSource={questions}
            columns={questionColumns}
            rowKey="id"
            loading={loading}
            rowContextMenu={(record) => [
              {
                key: 'remove',
                label: t('pages.lessonDetail.ctxRemove'),
                danger: true,
                onClick: () => {
                  Modal.confirm({
                    centered: true,
                    title: t('pages.lessonDetail.removeConfirmTitle'),
                    content: t('pages.lessonDetail.removeConfirmDesc'),
                    okText: t('pages.lessonDetail.removeOk'),
                    cancelText: t('common.cancel'),
                    okButtonProps: { danger: true },
                    onOk: () => handleRemoveQuestion(record.id),
                  });
                },
              },
            ]}
            pagination={{
              current: page,
              pageSize,
              showSizeChanger: true,
              pageSizeOptions: ['8', '15', '25', '50'],
              showTotal: (total, range) => t('pages.lessonDetail.showingFooter', { start: range[0], end: range[1], total }),
              onChange: (p, ps) => {
                setPage(p);
                setPageSize(ps);
              },
            }}
            scroll={{ x: 800 }}
          />
        </div>
      </Card>
    </div>
  );
};
