import { useI18n } from "../../../i18n/I18n";
import { Checkbox, Image, Input, Radio, Space, Tag, Typography } from 'antd';
import { QUESTION_TYPE, type QuestionType } from '../../../constants/assessmentConstants';
import type { Question } from '../../../interfaces/velica.interfaces';
import { MathRenderer } from '../MathRenderer/MathRenderer';
import './questionView.css';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  [QUESTION_TYPE.MCQ]: 'Một đáp án',
  [QUESTION_TYPE.MULTI_CHOICE]: 'Nhiều đáp án',
  [QUESTION_TYPE.TRUE_FALSE]: 'Đúng / Sai',
  [QUESTION_TYPE.FILL_BLANK]: 'Điền khuyết',
  [QUESTION_TYPE.ESSAY]: 'Tự luận',
};

export function optionLetter(index: number): string {
  const letter = String.fromCharCode(65 + index % 26);
  return index < 26 ? letter : optionLetter(Math.floor(index / 26) - 1) + letter;
}

export function answerSelection(value: string, type?: QuestionType): string[] {
  if (!value) return [];
  if (type !== QUESTION_TYPE.MULTI_CHOICE) return [value];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
}

export function resolveAnswerSelection(value: string, type: QuestionType, options: Question['options']) {
  const values = answerSelection(value, type).map((entry) => entry.trim()).filter(Boolean);
  const selected = new Set<string>();
  let unresolved = Boolean(value.trim() && !values.length);
  for (const entry of values) {
    const byId = options?.find((option) => option.id === entry);
    const matchingText = options?.filter((option) => option.text.trim() === entry) ?? [];
    const option = byId ?? (matchingText.length === 1 ? matchingText[0] : undefined);
    if (option) selected.add(option.id);
    else unresolved = true;
  }
  return { selected: [...selected], unresolved };
}

export function QuestionOptionLabel({ type, index, text }: { type: QuestionType; index: number; text: string }) {
  const { t } = useI18n();
  const label = type === QUESTION_TYPE.TRUE_FALSE && (text === 'Đúng' || text === 'Sai') ? t(text) : text;
  return <span className="question-option-label">
    {type !== QUESTION_TYPE.TRUE_FALSE && <span className="question-option-key">{type === QUESTION_TYPE.FILL_BLANK ? index + 1 : optionLetter(index)}</span>}
    <span className="question-option-text"><MathRenderer content={label || t('Chưa nhập nội dung')} /></span>
  </span>;
}

export type QuestionContent = Pick<Question, 'content' | 'type' | 'options' | 'explanation' | 'imageUrl' | 'imageAlt' | 'fillBlankMatch'>;

export function QuestionPrompt({ content, imageUrl, imageAlt }: Pick<Question, 'content' | 'imageUrl' | 'imageAlt'>) {
  const { t: translateUI } = useI18n();
  return <div className="question-prompt">
    {content?.trim() ? <MathRenderer content={content} /> : <Typography.Text type="secondary">{translateUI("Chưa nhập nội dung câu hỏi.")}</Typography.Text>}
    {imageUrl && <Image src={imageUrl} alt={imageAlt?.trim() || translateUI('Ảnh đính kèm câu hỏi')} />}
  </div>;
}

export function QuestionView({ question, showAnswers = false, rubricName, selected = [], review = false }: {
  question: QuestionContent; showAnswers?: boolean; rubricName?: string; selected?: string[]; review?: boolean;
}) {
  const { t: translateUI } = useI18n();
  const { type, options, explanation } = question;
  const essay = type === QUESTION_TYPE.ESSAY;
  const blank = type === QUESTION_TYPE.FILL_BLANK;
  const textResponse = essay || blank;
  const showOptions = !textResponse || (blank && showAnswers);
  return <div className="question-view">
    <QuestionPrompt content={question.content} imageUrl={question.imageUrl} imageAlt={question.imageAlt} />
    {showOptions && <section className="question-view-section">
      <Typography.Title level={5}>{blank ? translateUI("Đáp án được chấp nhận") : translateUI("Phương án trả lời")}</Typography.Title>
      {blank && <Typography.Text type="secondary">{question.fillBlankMatch === 'EXACT' ? translateUI("Phân biệt chữ hoa và chữ thường") : translateUI("Bỏ qua chữ hoa và chữ thường")}</Typography.Text>}
      {options?.length ? <ul className="question-options">
        {options.map((option, index) => {
          const correct = showAnswers && option.isCorrect;
          const chosen = selected.includes(option.id);
          return <li className="question-option" data-correct={correct || undefined} data-selected={chosen || undefined} key={option.id ?? index}>
            {type === QUESTION_TYPE.MULTI_CHOICE && !showAnswers && !review && <Checkbox checked={false} disabled aria-label={translateUI("Ô chọn phương án")} />}
            {(type === QUESTION_TYPE.MCQ || type === QUESTION_TYPE.TRUE_FALSE) && !showAnswers && !review &&
              <Radio checked={false} disabled aria-label={translateUI("Ô chọn phương án")} />}
            <QuestionOptionLabel type={type} index={index} text={option.text} />
            {(chosen || (correct && !blank)) && <Space size={4} wrap>
              {chosen && <Tag color="processing">{translateUI("Đã chọn")}</Tag>}
              {correct && !blank && <Tag color="success">{translateUI("Đáp án đúng")}</Tag>}
            </Space>}
          </li>;
        })}
      </ul> : <Typography.Text type="secondary">{blank ? translateUI("Chưa có đáp án.") : translateUI("Không có dữ liệu phương án.")}</Typography.Text>}
    </section>}
    {textResponse && !showAnswers && !review && <div className="question-view-section">
      <Typography.Title level={5}>{translateUI("Câu trả lời")}</Typography.Title>
      {essay ? <Input.TextArea disabled rows={3} aria-label={translateUI("Câu trả lời tự luận")} /> : <Input disabled aria-label={translateUI("Ô điền đáp án")} />}
    </div>}
    {essay && showAnswers && rubricName && <section className="question-view-section">
      <Typography.Title level={5}>{translateUI("Rubric chấm")}</Typography.Title>
      <Typography.Text>{rubricName}</Typography.Text>
    </section>}
    {showAnswers && explanation?.trim() && <section className="question-view-section">
      <Typography.Title level={5}>{translateUI("Giải thích đáp án")}</Typography.Title>
      <MathRenderer content={explanation} />
    </section>}
  </div>;
}
