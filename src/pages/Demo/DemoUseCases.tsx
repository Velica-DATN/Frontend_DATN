import { useAuth } from '../../context/AuthContext';
import { LanguageSwitcher, useI18n, useLocalizedError } from '../../i18n/I18n';
import { useState } from 'react';
import { Alert, Button, Card, Col, Empty, Input, List, Row, Select, Space, Steps, Tag, Typography } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { assessmentService, classService, gradingService } from '../../api/services';
import { ROLE, ROLE_LABELS, UserRole } from '../../constants/roleConstants';
import { ASSESSMENT_STATUS } from '../../constants/assessmentConstants';
import { ROUTE_PATHS } from '../../router/constants/routePaths';
import useCases from './useCases.json';

type UseCase = typeof useCases[number];
type CaseKind = 'normal' | 'alternative' | 'exceptions';
const features = [...new Set(useCases.map(({ feature }) => feature))];
const interpolate = (route: string, id: string) => route.replace(/:(?:id|classId|submissionId)/, encodeURIComponent(id));

const guestRoutes: Record<string, string> = {
  UC01: ROUTE_PATHS.AUTH.REGISTER,
  UC02: ROUTE_PATHS.AUTH.LOGIN,
  UC03: `${ROUTE_PATHS.AUTH.LOGIN}?provider=google`,
  UC08: ROUTE_PATHS.AUTH.FORGOT_PASSWORD,
};

function rolesFor(entry: UseCase) {
  return Object.values(ROLE).filter((role) => entry.actor.toUpperCase().includes(role));
}

async function workArea(entry: UseCase, role: UserRole) {
  const number = Number(entry.id.slice(2));
  const teacher = ROUTE_PATHS.TEACHER;
  const student = ROUTE_PATHS.STUDENT;
  const admin = ROUTE_PATHS.ADMIN;
  const landing = role === ROLE.ADMIN ? admin.DASHBOARD : role === ROLE.STUDENT ? student.CLASSES : teacher.CLASSES;
  if (number === 5 || number === 6) return ROUTE_PATHS.PROFILE.PERSONAL_INFO;
  if (number === 7) return ROUTE_PATHS.PROFILE.SECURITY;
  if (number <= 10) return number >= 9 ? `${landing}?showNotifications=1` : landing;
  if (role === ROLE.ADMIN) return number === 104 ? admin.AUDIT_LOGS : number >= 102 ? admin.DASHBOARD : admin.USERS;

  if (role === ROLE.STUDENT) {
    if (number === 79) return student.GRADE_REVIEWS;
    if (number === 88 || number === 18) {
      const [room] = await classService.getForStudent();
      return room ? `${interpolate(student.CLASS_DETAIL, room.id)}${number === 88 ? '?tab=gradebook' : ''}` : student.CLASSES;
    }
    if (number < 56) return number === 55 ? student.ASSESSMENTS : student.CLASSES;
    const [exams, submissions] = await Promise.all([assessmentService.getForStudent(), gradingService.getMySubmissions()]);
    if (number >= 60) {
      const exam = exams.find((item) => item.gradesPublishedAt && submissions.some((paper) => paper.assessmentId === item.id));
      const submitted = exam ?? exams.find((item) => submissions.some((paper) => paper.assessmentId === item.id));
      return submitted ? interpolate(number === 60 ? student.ASSESSMENT_SUBMISSION : student.ASSESSMENT_REVIEW, submitted.id) : student.ASSESSMENTS;
    }
    const now = Date.now();
    const exam = exams.find((item) =>
      (!item.startTime || Date.parse(item.startTime) <= now) && (!item.endTime || Date.parse(item.endTime) > now) &&
      !submissions.some((paper) => paper.assessmentId === item.id),
    );
    // Open instructions first so viewers decide when the one allowed attempt starts.
    return exam ? interpolate(student.ASSESSMENT_INSTRUCTIONS, exam.id) : student.ASSESSMENTS;
  }

  if (number === 11) return teacher.SYLLABUS_CREATE;
  if (number <= 15) return teacher.SYLLABUS;
  if (number >= 26 && number <= 30) return teacher.LESSONS;
  if (number >= 31 && number <= 34) return teacher.QUESTION_LEVELS;
  if (number >= 35 && number <= 41) return teacher.QUESTION_BANK;
  if (number === 44) return teacher.RUBRICS_CREATE;
  if (number >= 42 && number <= 46) return teacher.RUBRICS;
  if (number === 49) return teacher.ASSESSMENT_BUILDER;
  if (number === 70 || number === 71) return teacher.GRADING_QUEUE;
  if (number === 78 || number === 79) return teacher.GRADE_APPEALS;
  if (number >= 47 && number <= 75) {
    const exams = await assessmentService.getAll();
    const draft = exams.find((item) => item.status === ASSESSMENT_STATUS.DRAFT);
    const exam = exams.find((item) => item.status === ASSESSMENT_STATUS.PUBLISHED);
    if (number >= 59 && number <= 69 && exam) {
      const now = Date.now();
      const open = exams.find((item) => item.status === ASSESSMENT_STATUS.PUBLISHED &&
        item.enableProctoring && (!item.startTime || Date.parse(item.startTime) <= now) &&
        (!item.endTime || Date.parse(item.endTime) > now));
      return interpolate(teacher.ASSESSMENT_MONITOR, (number === 65 ? exam : open ?? exam).id);
    }
    if (number >= 72 && exam) return interpolate(teacher.ASSESSMENT_RESULTS, exam.id);
    if ([51, 52, 53].includes(number) && draft) return interpolate(teacher.ASSESSMENT_BUILDER_EDIT, draft.id);
    return teacher.ASSESSMENTS;
  }
  if ([18, 19, 22, 23, 24, 25].includes(number) || number >= 80) {
    const rooms = await classService.getAll();
    const room = rooms.find((item) => !item.isDeleted);
    if (room) {
      const target = interpolate(teacher.CLASS_DETAIL, room.id);
      if (number >= 22 && number <= 25) return `${target}?tab=members`;
      if (number >= 80 && number <= 87) return `${target}?tab=gradebook`;
      if (number >= 89) return `${target}?tab=analytics&subView=${number === 93 ? 'PSYCHOMETRICS' : number === 90 ? 'CLO' : 'COMPARATIVE'}`;
      return target;
    }
  }
  return teacher.CLASSES;
}

function CasePreview({ entry }: { entry: UseCase }) {
  const { t: translateUI } = useI18n();
  const [kind, setKind] = useState<CaseKind>('normal');
  const [step, setStep] = useState(0);
  const [caseIndex, setCaseIndex] = useState(0);
  const [played, setPlayed] = useState(false);
  const steps = entry.normal;
  const complete = step === steps.length;
  const scenarios = kind === 'normal' ? [] : entry[kind];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Select<CaseKind> value={kind} aria-label={translateUI("Loại kịch bản")} style={{ width: '100%', maxWidth: 340 }}
        onChange={(next) => { setKind(next); setStep(0); setCaseIndex(0); setPlayed(false); }} options={[
          { value: 'normal', label: translateUI("Luồng chính") },
          { value: 'alternative', label: translateUI("Luồng thay thế ({count})", { count: entry.alternative.length }), disabled: !entry.alternative.length },
          { value: 'exceptions', label: translateUI("Ngoại lệ ({count})", { count: entry.exceptions.length }), disabled: !entry.exceptions.length },
        ]} />
      {kind === 'normal' ? (
        <>
          <Steps direction="vertical" size="small" current={step}
            items={steps.map((description, index) => ({
              title: description,
              status: index < step ? 'finish' : index === step ? 'process' : 'wait',
            }))} />
          {complete && <Alert type="success" message={translateUI("Kết quả theo đặc tả")}
            description={entry.after.map((item) => <div key={item}>{item}</div>)} />}
          <Space wrap>
            <Button disabled={step === 0} onClick={() => setStep((value) => value - 1)}>{translateUI("Bước trước")}</Button>
            <Button type="primary" disabled={complete} onClick={() => setStep((value) => value + 1)}>
              {step === steps.length - 1 ? translateUI("Xem kết quả") : translateUI("Thực hiện bước")}
            </Button>
          </Space>
        </>
      ) : (
        <>
          <Select<number> aria-label={translateUI("Chọn tình huống")} value={caseIndex} style={{ width: '100%' }}
            onChange={(next) => { setCaseIndex(next); setPlayed(false); }}
            options={scenarios.map((description, value) => ({ value, label: description }))} />
          <Button type="primary" onClick={() => setPlayed(true)} disabled={played}>{translateUI("Xem phản hồi mô phỏng")}</Button>
          {played && <Alert type={kind === 'exceptions' ? 'error' : 'info'} message={translateUI("Phản hồi theo đặc tả")}
            description={scenarios[caseIndex]} />}
        </>
      )}
    </Space>
  );
}

export const DemoUseCases = () => {
  const { t: translateUI, locale: uiLocale } = useI18n();
  const { enterDemoRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [feature, setFeature] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useLocalizedError();
  const selected = useCases.find((entry) => entry.id === params.get('uc')) ?? useCases[0];
  const needle = query.trim().toLocaleLowerCase(uiLocale);
  const visible = useCases.filter((entry) => (!feature || entry.feature === feature) &&
    [entry.id, entry.title, entry.summary, entry.actor].some((value) => value.toLocaleLowerCase(uiLocale).includes(needle)));
  const guest = guestRoutes[selected.id];

  const open = async (role: UserRole) => {
    setBusy(true);
    setError('');
    try {
      await enterDemoRole(role);
      navigate(await workArea(selected, role));
    } catch (cause) {
      setError(cause, "Không mở được khu vực demo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="container py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
        <Typography.Title level={2} className="m-0">{translateUI("Demo use case Velica")}</Typography.Title>
        <Space wrap>
          <LanguageSwitcher />
          <Button onClick={() => navigate(ROUTE_PATHS.HOME)}>{translateUI("Về ứng dụng")}</Button>
        </Space>
      </div>
      <Typography.Paragraph type="secondary">
        {translateUI("{count} use case từ Report 3. Chọn tình huống để xem phản hồi theo đặc tả hoặc mở màn nghiệp vụ với tài khoản mẫu.", { count: useCases.length })}
      </Typography.Paragraph>
      <Row gutter={[18, 18]}>
        <Col xs={24} lg={8}>
          <Card styles={{ body: { padding: 14 } }}>
            <Space direction="vertical" className="w-100">
              <Input.Search placeholder={translateUI("Tìm mã, chức năng hoặc vai trò")} aria-label={translateUI("Tìm use case")}
                allowClear value={query} onChange={(event) => setQuery(event.target.value)} />
              <Select aria-label={translateUI("Nhóm chức năng")} placeholder={translateUI("Tất cả chức năng")} allowClear
                style={{ width: '100%' }} value={feature} onChange={setFeature}
                options={features.map((name) => ({ value: name, label: name }))} />
              <div style={{ maxHeight: '65vh', overflow: 'auto' }}>
                <List size="small" dataSource={visible} locale={{ emptyText: <Empty description={translateUI("Không tìm thấy use case")} /> }}
                  renderItem={(entry) => (
                    <List.Item style={{ paddingInline: 0 }}>
                      <Button type={selected.id === entry.id ? 'primary' : 'text'} block
                        style={{ height: 'auto', whiteSpace: 'normal', textAlign: 'left' }}
                        aria-current={selected.id === entry.id ? 'true' : undefined}
                        onClick={() => { setError(''); setParams({ uc: entry.id }); }}>
                        {entry.id} · {entry.title}
                      </Button>
                    </List.Item>
                  )} />
              </div>
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={16}>
          <Space direction="vertical" size="large" className="w-100">
            <Card>
              <Space wrap><Tag color="blue">{selected.actor}</Tag><Tag>{selected.feature}</Tag></Space>
              <Typography.Title level={3} className="mt-2">{selected.id} · {selected.title}</Typography.Title>
              <Typography.Paragraph>{selected.summary}</Typography.Paragraph>
              {selected.guide && <Typography.Paragraph type="secondary">{selected.guide}</Typography.Paragraph>}
              <Space wrap>
                {guest ? <Button onClick={() => navigate(guest)}>{translateUI("Mở màn nghiệp vụ")}</Button> :
                  rolesFor(selected).map((role) => <Button key={role} loading={busy} onClick={() => void open(role)}>
                    {translateUI("Mở với vai trò {role}", { role: translateUI(ROLE_LABELS[role]) })}
                  </Button>)}
              </Space>
              {error && <Alert className="mt-2" type="error" message={error} />}
              <details className="mt-3">
                <summary>{translateUI("Điều kiện và quy tắc")}</summary>
                {[...selected.trigger, ...selected.before, ...selected.rules].map((item) => <div key={item}>{item}</div>)}
              </details>
            </Card>
            <Card title={translateUI("Mô phỏng kịch bản theo đặc tả")}>
              <CasePreview key={selected.id} entry={selected} />
            </Card>
          </Space>
        </Col>
      </Row>
    </main>
  );
};
