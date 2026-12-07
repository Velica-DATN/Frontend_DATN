import React, { useState, useEffect } from 'react';
import { Button } from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { ROLE } from '../../../constants/roleConstants';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';

export const SyllabusDetail: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isStudent = mockService.getCurrentRole() === ROLE.STUDENT;
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const syl = await mockService.getSyllabusById(id || 'syl-1');
      setSyllabus(syl);
      setLoading(false);
    };
    fetchData();
  }, [id]);

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar mb-3">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(isStudent ? ROUTE_PATHS.STUDENT.SYLLABUS : ROUTE_PATHS.TEACHER.SYLLABUS)}
          className="velica-back-btn"
        >
          {t('pages.syllabusDetail.backBtn')}
        </Button>
      </div>

      <SyllabusView
        syllabus={syllabus}
        editable={!isStudent}
        onSyllabusUpdated={(updated) => setSyllabus(updated)}
      />
    </div>
  );
};
