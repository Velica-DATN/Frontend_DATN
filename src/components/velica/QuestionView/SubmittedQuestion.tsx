import { useI18n } from "../../../i18n/I18n";
import { Tag, Typography } from 'antd';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import type { Submission } from '../../../interfaces/velica.interfaces';
import { MathRenderer } from '../MathRenderer/MathRenderer';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import { QUESTION_TYPE_LABELS, QuestionView, resolveAnswerSelection, type QuestionContent } from './QuestionView';

type Answer = Pick<Submission['answers'][number], 'questionContent' | 'questionType' | 'studentAnswer' | 'pointsAwarded' | 'maxPoints' | 'feedback'>;

export function SubmittedQuestion({ answer, question, number, showAnswers = false, showScore = true, responseLabel = 'Bài làm của sinh viên' }: {
  answer: Answer;
  question?: QuestionContent;
  number: number;
  showAnswers?: boolean;
  showScore?: boolean;
  responseLabel?: string;
}) {
  const { t: translateUI } = useI18n();
  const type = question?.type ?? answer.questionType;
  const written = type === QUESTION_TYPE.ESSAY || type === QUESTION_TYPE.FILL_BLANK;
  const empty = !answer.studentAnswer.trim() || (type === QUESTION_TYPE.MULTI_CHOICE && /^\[\s*\]$/.test(answer.studentAnswer.trim()));
  const { selected, unresolved } = written ? { selected: [], unresolved: false }
    : resolveAnswerSelection(answer.studentAnswer, type, question?.options);
  return <article className="submitted-question" id={`paper-question-${number}`}>
    <header className="submitted-question-header">
      <h2>{translateUI("Câu") + " "}{number}</h2>
      <Tag>{translateUI(QUESTION_TYPE_LABELS[type])}</Tag>
      {showScore && <div className="submitted-question-score">
        {answer.pointsAwarded == null
          ? <StatusBadge status="PENDING_MANUAL" label={translateUI("Chờ chấm")} size="sm" />
          : <Tag color={answer.pointsAwarded === answer.maxPoints ? 'success' : 'default'}>
            {answer.pointsAwarded} / {answer.maxPoints}{" " + translateUI("điểm")}</Tag>}
      </div>}
    </header>
    <div className="submitted-question-body">
      <QuestionView question={{ ...question, content: question?.content || answer.questionContent, type }}
        review showAnswers={showAnswers} selected={selected} />
      {(written || empty || unresolved) && <section className="question-response">
        <Typography.Title level={5}>{responseLabel}</Typography.Title>
        {empty ? <Typography.Text type="secondary">{translateUI("Chưa trả lời")}</Typography.Text>
          : written ? <MathRenderer content={answer.studentAnswer} />
          : <Typography.Text type="secondary">{selected.length ? translateUI("Một số phương án") : translateUI("Phương án đã chọn")} {translateUI("không đối chiếu được với bản đề.")}</Typography.Text>}
      </section>}
      {showScore && answer.feedback && <section className="question-response question-response--feedback">
        <Typography.Title level={5}>{translateUI("Nhận xét của giảng viên")}</Typography.Title>
        <MathRenderer content={answer.feedback} />
      </section>}
    </div>
  </article>;
}

export function SubmittedPaper({ entries, showAnswers = false, showScore = true, responseLabel }: {
  entries: { answer: Answer & { questionId: string }; question?: QuestionContent }[];
  showAnswers?: boolean;
  showScore?: boolean;
  responseLabel?: string;
}) {
  const { t: translateUI } = useI18n();
  if (!entries.length) return <Typography.Text type="secondary">{translateUI("Bản nộp chưa có dữ liệu câu hỏi.")}</Typography.Text>;
  return <div className="submitted-paper">
    <nav aria-label={translateUI("Đi tới câu hỏi")} className="submitted-paper-index">
      <Typography.Text strong>{translateUI("Câu hỏi")}</Typography.Text>
      {entries.map(({ answer }, index) => <a key={answer.questionId} href={`#paper-question-${index + 1}`}
        aria-label={translateUI("Đến câu {number}", { number: index + 1 })}>{index + 1}</a>)}
    </nav>
    {entries.map(({ answer, question }, index) => <SubmittedQuestion key={answer.questionId}
      answer={answer} question={question} number={index + 1} showAnswers={showAnswers} showScore={showScore} responseLabel={responseLabel} />)}
  </div>;
}
