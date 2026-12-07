import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Space,
  Modal,
  Drawer,
  List,
  Divider,
  Input,
  Segmented,
  Empty,
} from 'antd';
import { BookOpen, User, PlusCircle, KeyRound, FileCheck2, Search, GraduationCap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { ClassRoom, Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { PageBackBar } from '../../../components/velica/PageBackBar/PageBackBar';
import { notifySuccess, notifyError } from '../../../utils/notify';

const { Title, Text, Paragraph } = Typography;

export const StudentClasses: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [selectedSyllabus, setSelectedSyllabus] = useState<Syllabus | null>(null);
  const [sylDrawerOpen, setSylDrawerOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [enrollCode, setEnrollCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<'active' | 'archived'>('active');

  const fetchData = async () => {
    const [clsList, sylList] = await Promise.all([
      mockService.getClasses(),
      mockService.getSyllabi(),
    ]);
    setClasses(clsList);
    setSyllabi(sylList);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const [selectedClass, setSelectedClass] = useState<ClassRoom | null>(null);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes
      .filter((c) => (statusTab === 'active' ? !c.isDeleted : !!c.isDeleted))
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.teacherName || '').toLowerCase().includes(q)
      );
  }, [classes, search, statusTab]);

  // UC20: Enroll in Classroom by Join Code
  const handleJoinClass = async () => {
    if (!enrollCode.trim()) {
      notifyError(t('classroom.joinCodeLabel'));
      return;
    }
    setIsJoining(true);
    try {
      const currentUser = mockService.getCurrentUser();
      const joined = await mockService.enrollByJoinCode(enrollCode, currentUser);
      setJoinModalOpen(false);
      setEnrollCode('');
      notifySuccess(t('classroom.joinSuccess', { name: joined.name }));
      await fetchData();
    } catch (err: any) {
      notifyError(err, t('classroom.joinInvalidCode'));
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <PageBackBar
        fallbackTo={ROUTE_PATHS.STUDENT.ASSESSMENTS}
        extra={
          <Button
            type="primary"
            icon={<PlusCircle size={16} />}
            onClick={() => setJoinModalOpen(true)}
            className="velica-btn-primary"
          >
            {t('classroom.joinByCode')}
          </Button>
        }
      />

      <div className="velica-page-header">
        <div>
          <Title level={4} className="velica-page-title">
            {t('classroom.studentTitle')}
          </Title>
        </div>
      </div>

      {/* UC17: Search & Active/Archived Filter */}
      <div className="velica-filter-toolbar mb-4">
        <div className="velica-filter-search">
          <Input
            prefix={<Search size={16} className="text-muted-color" />}
            placeholder={t('pages.studentClasses.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
        </div>
        <Segmented
          value={statusTab}
          onChange={(val) => setStatusTab(val as 'active' | 'archived')}
          options={[
            { label: t('classroom.activeTab'), value: 'active' },
            { label: t('classroom.archivedTab'), value: 'archived' },
          ]}
        />
      </div>

      {filteredClasses.length === 0 ? (
        <Card className="velica-card">
          <Empty description={t('common.noData')} />
        </Card>
      ) : (
        <Row gutter={[20, 20]}>
          {filteredClasses.map((cls, idx) => {
            const coverVariant = idx % 4 === 0 ? '' : `velica-course-cover-${idx % 4}`;
            return (
              <Col xs={24} sm={12} lg={8} key={cls.id}>
                <div className="velica-course-card">
                  <div className={`velica-course-cover ${coverVariant}`}>
                    <div className="velica-course-cover-top">
                      <span className="velica-course-cover-code">{cls.code}</span>
                      <span className="velica-course-cover-term">
                        {cls.isDeleted ? t('statuses.ARCHIVED') : cls.term || 'HK1 2026'}
                      </span>
                    </div>
                  </div>

                  <div className="velica-course-body">
                    <div>
                      <h3 className="velica-course-name" title={cls.name}>
                        {cls.name}
                      </h3>

                      <p className="velica-course-desc">
                        {cls.description}
                      </p>

                      <div className="d-flex flex-col gap-1.5 text-sm text-secondary-color mb-3">
                        <div>
                          <span className="text-muted-color">{t('roles.TEACHER')}:</span>{' '}
                          <Text strong className="text-primary-color">{cls.teacherName}</Text>
                        </div>
                        <div>
                          <span className="text-muted-color">{t('nav.teacherSyllabus')}:</span>{' '}
                          <span className="text-secondary-color">{cls.syllabusName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="velica-course-actions-footer">
                      <Button
                        type="primary"
                        size="small"
                        onClick={() => navigate(ROUTE_PATHS.STUDENT.CLASS_DETAIL.replace(':id', cls.id))}
                        className="velica-btn-primary flex-1"
                      >
                        {t('common.viewDetails')} →
                      </Button>

                      <Button
                        type="default"
                        size="small"
                        onClick={() => navigate(`${ROUTE_PATHS.STUDENT.CLASS_DETAIL.replace(':id', cls.id)}?tab=assessments`)}
                        className="velica-btn-action"
                      >
                        {t('nav.studentAssessments')}
                      </Button>
                    </div>
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      )}

      {/* Syllabus Drawer */}
      <Drawer
        title={selectedClass ? `${selectedClass.name} (${selectedClass.code})` : ''}
        open={sylDrawerOpen}
        onClose={() => setSylDrawerOpen(false)}
        width={520}
        footer={
          <div className="d-flex justify-end">
            <Button onClick={() => setSylDrawerOpen(false)} className="velica-btn-action">
              {t('common.close')}
            </Button>
          </div>
        }
      >
        <div>
          <div className="velica-clo-card mb-3">
            <Text strong className="d-block mb-1 text-brand-color text-base">
              {selectedSyllabus?.name}
            </Text>
            <Paragraph type="secondary" className="m-0 velica-page-desc">
              {selectedClass?.description || selectedSyllabus?.description}
            </Paragraph>
          </div>
          <Divider className="my-3" />
          <List
            size="small"
            dataSource={selectedSyllabus?.learningObjectives || []}
            renderItem={(item) => (
              <List.Item className="py-2">
                <Tag color="blue" className="rounded-2 font-medium">{item.code}</Tag>
                <span className="text-secondary-color">{item.description}</span>
              </List.Item>
            )}
          />
        </div>
      </Drawer>

      {/* Join Class Modal (UC20) */}
      <Modal
        title={t('classroom.joinDrawerTitle')}
        open={joinModalOpen}
        onCancel={() => setJoinModalOpen(false)}
        centered
        width={480}
        footer={[
          <Button key="cancel" onClick={() => setJoinModalOpen(false)} className="velica-btn-action">
            {t('common.cancel')}
          </Button>,
          <Button
            key="confirm"
            type="primary"
            loading={isJoining}
            onClick={handleJoinClass}
            className="velica-btn-primary"
          >
            {t('common.confirm')}
          </Button>,
        ]}
      >
        <div className="py-2">
          <Paragraph type="secondary" className="text-xs">
            {t('classroom.joinCodeLabel')} (VD: <code>VLC-892K</code>, <code>SE301.P01</code>, <code>CS204.P02</code>)
          </Paragraph>
          <Input
            placeholder={t('pages.studentClasses.joinCodePlaceholder')}
            value={enrollCode}
            onChange={(e) => setEnrollCode(e.target.value)}
            onPressEnter={handleJoinClass}
            size="large"
            prefix={<KeyRound size={16} className="text-muted-color" />}
          />
        </div>
      </Modal>
    </div>
  );
};
