import { useI18n, useLocalizedError } from "../../../i18n/I18n";
import { LoadingState } from '../../../components/velica/LoadingState';
import React, { useState, useEffect } from 'react';
import { Alert, Button, Empty } from 'antd';
import { useParams } from 'react-router-dom';
import { classService } from '../../../api/services';
import { Syllabus } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { SyllabusView } from '../../../components/velica/SyllabusView/SyllabusView';
import { DetailHeading } from '../../../components/velica/DetailHeading';

export const SyllabusDetail: React.FC = () => {
  const { t: translateUI } = useI18n();
  const { id } = useParams<{ id: string }>();
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useLocalizedError();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void (id ? classService.getSyllabusById(id) : Promise.resolve(null))
      .then((result) => { if (active) setSyllabus(result); })
      .catch((cause) => { if (active) setError(cause, "Không thể tải đề cương."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, retry]);

  return (
    <div className="animate-fade-in">
      {!loading && !error && syllabus ? <SyllabusView syllabus={syllabus} editable backTo={ROUTE_PATHS.TEACHER.SYLLABUS} /> : <>
        <DetailHeading title={translateUI("Chi tiết đề cương")} parent={{ to: ROUTE_PATHS.TEACHER.SYLLABUS, label: 'Đề cương' }}  />
        {error ? <Alert type="error" message={error} action={<Button onClick={() => setRetry((key) => key + 1)}>{translateUI("Thử lại")}</Button>} />
          : loading ? <LoadingState label={translateUI("Đang tải đề cương")} /> : <Empty description={translateUI("Không tìm thấy đề cương.")} />}
      </>}
    </div>
  );
};
