import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Steps,
  Button,
  Card,
  Form,
  Input,
  Select,
  InputNumber,
  Radio,
  Switch,
  Space,
  Typography,
  Tag,
  Divider,
  Alert,
  message,
  Row,
  Col,
  Tooltip,
  Pagination,
  Badge,
  Progress,
  Modal,
  Dropdown,
  Popconfirm,
  Tabs,
  Checkbox,
  Segmented,
  DatePicker,
  Image,
} from 'antd';
import dayjs from 'dayjs';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Wand2,
  Lock,
  Plus,
  Trash2,
  ShieldCheck,
  Calculator,
  Image as ImageIcon,
  Eye,
  Search,
  Filter,
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  BarChart2,
  RotateCcw,
  CheckSquare,
  Dice5,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Scale,
  Lightbulb,
  Award,
  Edit3,
  Database,
  PlusCircle,
  FileQuestion,
  X,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../../api/mocks/mockService';
import {
  Assessment,
  ClassRoom,
  Question,
  QuestionOption,
  Syllabus,
  SubmissionFormat,
  FileConstraintConfig,
  RubricPreset,
  EvaluationType,
  QuestionGradingConfig,
  Submission,
} from '../../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../../router/constants/routePaths';
import {
  ASSESSMENT_STATUS,
  ASSESSMENT_TYPE,
  QUESTION_TYPE,
  SUBMISSION_FORMAT,
  EVALUATION_TYPE,
} from '../../../../constants/assessmentConstants';
import {
  ASSESSMENT_TYPE_CATALOG,
  QUESTION_TYPE_CATALOG,
  QUESTION_DIFFICULTY_CATALOG,
} from '../../../../constants/catalogConstants';
import { MathRenderer } from '../../../../components/velica/MathRenderer/MathRenderer';
import { MathFormulaToolbar } from '../../../../components/velica/MathRenderer/MathFormulaToolbar';
import {
  RandomExamGeneratorModal,
  GeneratedExamResult,
} from '../../../../components/velica/RandomExamGenerator/RandomExamGeneratorModal';
import { ImportDraftCsvModal } from './ImportDraftCsvModal';
import { ActionTable as Table } from '@/components/velica/ActionTable/ActionTable';
import { notifySuccess, notifyError } from '../../../../utils/notify';

const { Title, Text, Paragraph } = Typography;

export const AssessmentBuilder: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const queryClassId = searchParams.get('classId');

  const [currentStep, setCurrentStep] = useState(0);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [allAssessments, setAllAssessments] = useState<Assessment[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [bankQuestions, setBankQuestions] = useState<Question[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<Question[]>([]);
  const [questionScores, setQuestionScores] = useState<Record<string, number>>({});
  const [isLocked, setIsLocked] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);

  // Step 2 Question Bank Filters & Pagination
  const [bankSearch, setBankSearch] = useState('');
  const [bankDifficultyFilter, setBankDifficultyFilter] = useState<string>('ALL');
  const [bankTypeFilter, setBankTypeFilter] = useState<string>('ALL');
  const [bankCloFilter, setBankCloFilter] = useState<string>('ALL');
  const [bankStatusFilter, setBankStatusFilter] = useState<'ALL' | 'UNSELECTED' | 'SELECTED'>('ALL');
  const [bankPage, setBankPage] = useState(1);
  const bankPageSize = 5;

  // Selected questions filters & pagination
  const [selectedSearch, setSelectedSearch] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('ALL');
  const [selectedPage, setSelectedPage] = useState(1);
  const selectedPageSize = 5;

  // Matrix stats summary expansion
  const [showMatrixSummary, setShowMatrixSummary] = useState(false);
  const [randomGeneratorOpen, setRandomGeneratorOpen] = useState(false);
  const [importDraftCsvOpen, setImportDraftCsvOpen] = useState(false);
  const [matrixModalOpen, setMatrixModalOpen] = useState(false);

  // Step 2 UI state
  const [showAnswersInList, setShowAnswersInList] = useState(true);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [questionModalTab, setQuestionModalTab] = useState<'compose' | 'bank'>('compose');
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [editQuestionIndex, setEditQuestionIndex] = useState<number | null>(null);

  // Rubrics State & Preview Modal
  const [rubricPresets, setRubricPresets] = useState<RubricPreset[]>([]);
  const [previewRubricModalOpen, setPreviewRubricModalOpen] = useState(false);
  const [activePreviewRubric, setActivePreviewRubric] = useState<RubricPreset | null>(null);

  const [form] = Form.useForm();
  const [questionForm] = Form.useForm();
  const watchedQuestionType = Form.useWatch('type', questionForm) || QUESTION_TYPE.MCQ;
  const watchedQuestionContent = Form.useWatch('content', questionForm) || '';
  const watchedQuestionImageUrl = Form.useWatch('imageUrl', questionForm);
  const watchedSubmissionFormat = Form.useWatch('submissionFormat', questionForm) || SubmissionFormat.PLAINTEXT;
  const questionImageInputRef = useRef<HTMLInputElement>(null);

  const handleQuestionImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      message.error(t('pages.assessmentBuilder.imgInvalidType'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      message.error(t('pages.assessmentBuilder.imgMaxSize'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        questionForm.setFieldValue('imageUrl', dataUrl);
        message.success(t('pages.assessmentBuilder.imgUploadSuccess'));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const watchedEvaluationType =
    Form.useWatch(['gradingConfig', 'evaluationType'], questionForm) ||
    EVALUATION_TYPE.MANUAL_GUIDELINE;
  const watchedRubricId = Form.useWatch(['gradingConfig', 'rubricId'], questionForm);
  const selectedRubric = rubricPresets.find((r) => r.id === watchedRubricId);

  const targetMaxScore = Form.useWatch('maxScore', form) || 10;
  const watchedStartTime = Form.useWatch('startTime', form);
  const watchedEndTime = Form.useWatch('endTime', form);
  const watchedTimeLimit = Form.useWatch('timeLimitMinutes', form) ?? 45;
  const watchedType = Form.useWatch('type', form);
  const watchedWeight = Form.useWatch('weight', form) ?? 10;

  const questionStats = useMemo(() => {
    const mcqQuestions = selectedQuestions.filter((q) => q.type !== 'ESSAY');
    const essayQuestions = selectedQuestions.filter((q) => q.type === 'ESSAY');
    const mcqCount = mcqQuestions.length;
    const essayCount = essayQuestions.length;
    const mcqPoints = mcqQuestions.reduce((sum, q) => sum + (questionScores[q.id] || 1), 0);
    const essayPoints = essayQuestions.reduce((sum, q) => sum + (questionScores[q.id] || 4), 0);
    const isHybrid = mcqCount > 0 && essayCount > 0;
    return {
      mcqCount,
      essayCount,
      mcqPoints,
      essayPoints,
      isHybrid,
      totalPoints: mcqPoints + essayPoints,
    };
  }, [selectedQuestions, questionScores]);

  const getDefaultExamWindow = () => {
    const start = dayjs().add(1, 'hour').startOf('hour');
    return {
      startTime: start.toISOString(),
      endTime: start.add(3, 'hour').toISOString(),
    };
  };

  const getDisabledDateTime = (selected: dayjs.Dayjs | null, minMoment: dayjs.Dayjs) => {
    if (!selected || !selected.isSame(minMoment, 'day')) return {};
    const minHour = minMoment.hour();
    const minMinute = minMoment.minute();
    return {
      disabledHours: () => Array.from({ length: minHour }, (_, i) => i),
      disabledMinutes: (selectedHour: number) =>
        selectedHour === minHour ? Array.from({ length: minMinute }, (_, i) => i) : [],
    };
  };

  const getExamWindowSummary = () => {
    if (!watchedStartTime || !watchedEndTime) {
      return {
        windowMinutes: null,
        windowStr: '',
        isError: false,
        isWarning: false,
        description: t('pages.assessmentBuilder.windowSelectPrompt'),
      };
    }
    const start = dayjs(watchedStartTime);
    const end = dayjs(watchedEndTime);
    if (!start.isValid() || !end.isValid()) {
      return {
        windowMinutes: null,
        windowStr: '',
        isError: true,
        isWarning: false,
        description: t('pages.assessmentBuilder.windowInvalidFormat'),
      };
    }
    const nowMinute = dayjs().startOf('minute');
    if (!isLocked && start.isBefore(nowMinute)) {
      return {
        windowMinutes: null,
        windowStr: '',
        isError: true,
        isWarning: false,
        description: t('pages.assessmentBuilder.windowStartInPast'),
      };
    }
    if (!isLocked && !end.isAfter(nowMinute)) {
      return {
        windowMinutes: null,
        windowStr: '',
        isError: true,
        isWarning: false,
        description: t('pages.assessmentBuilder.windowEndInPast'),
      };
    }
    const diffMinutes = end.diff(start, 'minute');
    if (diffMinutes <= 0) {
      return {
        windowMinutes: 0,
        windowStr: t('pages.assessmentBuilder.zeroMinutes'),
        isError: true,
        isWarning: false,
        description: t('pages.assessmentBuilder.windowEndBeforeStart'),
      };
    }
    const hours = Math.floor(diffMinutes / 60);
    const mins = diffMinutes % 60;
    const windowStr =
      hours > 0
        ? mins > 0
          ? t('pages.assessmentBuilder.durationHoursMins', { hours, mins })
          : t('pages.assessmentBuilder.durationHoursOnly', { hours })
        : t('pages.assessmentBuilder.durationMinsOnly', { mins });
    const isWarning = Boolean(watchedTimeLimit && watchedTimeLimit > diffMinutes);
    const description = isWarning
      ? t('pages.assessmentBuilder.windowDurationWarn', {
          limit: watchedTimeLimit,
          window: windowStr,
        })
      : t('pages.assessmentBuilder.windowDurationInfo', {
          window: windowStr,
          start: start.format('HH:mm DD/MM/YYYY'),
          end: end.format('HH:mm DD/MM/YYYY'),
          limit: watchedTimeLimit,
          endTime: end.format('HH:mm'),
        });
    return {
      windowMinutes: diffMinutes,
      windowStr,
      isError: false,
      isWarning,
      description,
    };
  };

  // Watch classId & syllabus category mapping
  const watchedClassId = Form.useWatch('classId', form);
  const watchedCategory = Form.useWatch('category', form);
  const selectedClass = classes.find((c) => c.id === watchedClassId);
  const currentClassSyllabus = syllabi.find((s) => s.id === selectedClass?.syllabusId);
  const syllabusAssessmentItems = currentClassSyllabus?.assessments || [];
  const activeSyllabusAssessmentItem = syllabusAssessmentItems.find(
    (item) => item.category === watchedCategory
  );

  // Inline Add Question states (below last question)
  const [showInlineAdd, setShowInlineAdd] = useState(false);
  const [inlineAddTab, setInlineAddTab] = useState<'bank' | 'compose'>('bank');
  const [inlineComposeForm] = Form.useForm();

  // Non-random Swap Question modal state
  const [swapModalState, setSwapModalState] = useState<{
    open: boolean;
    questionIndex: number | null;
    targetQuestion: Question | null;
  }>({ open: false, questionIndex: null, targetQuestion: null });

  const refreshRubricPresets = async () => {
    try {
      const rs = await mockService.getRubricPresets();
      setRubricPresets(rs);
      notifySuccess(t('pages.assessmentBuilder.rubricRefreshSuccess'));
    } catch (err) {
      notifyError(err, t('pages.assessmentBuilder.rubricRefreshErr'));
    }
  };

  // Helper to map question to CLO
  const getQuestionClo = (q: Question) => {
    if (q.cloId) return q.cloId;
    if (q.lessonId === 'les-1') return 'CLO1';
    if (q.lessonId === 'les-2') return 'CLO2';
    if (q.lessonId === 'les-3') return 'CLO3';
    return 'CLO1';
  };

  // Unified Modern Badge Helpers
  const getTypeBadgeClass = (type: string) => {
    if (type === QUESTION_TYPE.MCQ) return 'velica-badge-type-mcq';
    if (type === QUESTION_TYPE.MULTI_CHOICE) return 'velica-badge-type-multi';
    if (type === QUESTION_TYPE.TRUE_FALSE) return 'velica-badge-type-tf';
    return 'velica-badge-type-essay';
  };

  const getTypeLabel = (type: string) => {
    if (type === QUESTION_TYPE.MCQ) return t('categories.questionTypes.MCQ');
    if (type === QUESTION_TYPE.MULTI_CHOICE) return t('categories.questionTypes.MULTI_CHOICE');
    if (type === QUESTION_TYPE.TRUE_FALSE) return t('categories.questionTypes.TRUE_FALSE');
    return t('categories.questionTypes.ESSAY');
  };

  const getCloBadgeClass = (clo: string) => {
    if (clo === 'CLO1') return 'velica-badge-clo-1';
    if (clo === 'CLO2') return 'velica-badge-clo-2';
    if (clo === 'CLO3') return 'velica-badge-clo-3';
    if (clo === 'CLO4') return 'velica-badge-clo-4';
    return 'velica-badge-clo';
  };

  const getDifficultyBadgeClass = (diff: string) => {
    if (diff === 'EASY') return 'velica-badge-diff-easy';
    if (diff === 'MEDIUM') return 'velica-badge-diff-medium';
    if (diff === 'HARD') return 'velica-badge-diff-hard';
    return 'velica-badge-diff-very-hard';
  };

  const getDifficultyLabel = (diff: string) => {
    if (diff === 'EASY') return t('categories.difficulties.EASY');
    if (diff === 'MEDIUM') return t('categories.difficulties.MEDIUM');
    if (diff === 'HARD') return t('categories.difficulties.HARD');
    return t('categories.difficulties.VERY_HARD');
  };

  // UC49: Class historical performance suggestion for difficulty matrix
  const classDifficultySuggestion = useMemo(() => {
    if (!watchedClassId) return null;
    const priorAsms = allAssessments.filter(
      (a) => a.classId === watchedClassId && a.id !== id && a.status === ASSESSMENT_STATUS.PUBLISHED
    );
    if (priorAsms.length === 0) return null;

    const priorIds = new Set(priorAsms.map((a) => a.id));
    const gradedSubs = allSubmissions.filter(
      (s) => priorIds.has(s.assessmentId) && s.score !== null && s.score !== undefined
    );
    if (gradedSubs.length === 0) return null;

    const avg10 =
      gradedSubs.reduce((sum, s) => sum + ((s.score as number) / (s.maxScore || 10)) * 10, 0) /
      gradedSubs.length;

    const profile =
      avg10 >= 8.0
        ? { tierKey: 'pages.assessmentBuilder.suggestTierHigh', ratios: { EASY: 20, MEDIUM: 40, HARD: 25, VERY_HARD: 15 } }
        : avg10 >= 6.0
        ? { tierKey: 'pages.assessmentBuilder.suggestTierBalanced', ratios: { EASY: 30, MEDIUM: 45, HARD: 20, VERY_HARD: 5 } }
        : { tierKey: 'pages.assessmentBuilder.suggestTierSupport', ratios: { EASY: 50, MEDIUM: 35, HARD: 15, VERY_HARD: 0 } };

    return {
      priorExamCount: priorAsms.length,
      submissionCount: gradedSubs.length,
      avg10: Number(avg10.toFixed(2)),
      ...profile,
    };
  }, [watchedClassId, allAssessments, allSubmissions, id]);

  const handleApplyClassSuggestion = () => {
    if (!classDifficultySuggestion || isLocked) return;
    const pool = bankQuestions.filter((q) => !q.isHidden);
    const totalCount = Math.min(pool.length, 6);
    if (totalCount === 0) return;

    const { ratios } = classDifficultySuggestion;
    const buckets: Array<{ key: 'EASY' | 'MEDIUM' | 'HARD' | 'VERY_HARD'; count: number }> = [
      { key: 'EASY', count: Math.round((totalCount * ratios.EASY) / 100) },
      { key: 'MEDIUM', count: Math.round((totalCount * ratios.MEDIUM) / 100) },
      { key: 'HARD', count: Math.round((totalCount * ratios.HARD) / 100) },
      { key: 'VERY_HARD', count: Math.round((totalCount * ratios.VERY_HARD) / 100) },
    ];

    const picked: Question[] = [];
    const pickedIds = new Set<string>();
    buckets.forEach(({ key, count }) => {
      const candidates = pool.filter((q) => q.difficulty === key && !pickedIds.has(q.id));
      candidates.slice(0, count).forEach((q) => {
        picked.push(q);
        pickedIds.add(q.id);
      });
    });

    if (picked.length < totalCount) {
      pool.forEach((q) => {
        if (picked.length < totalCount && !pickedIds.has(q.id)) {
          picked.push(q);
          pickedIds.add(q.id);
        }
      });
    }

    const perPoint = Number((targetMaxScore / Math.max(picked.length, 1)).toFixed(2));
    const nextScores: Record<string, number> = {};
    picked.forEach((q, idx) => {
      if (idx === picked.length - 1) {
        const used = Object.values(nextScores).reduce((s, v) => s + v, 0);
        nextScores[q.id] = Number((targetMaxScore - used).toFixed(2));
      } else {
        nextScores[q.id] = perPoint;
      }
    });

    setSelectedQuestions(picked);
    setQuestionScores(nextScores);
    message.success(
      t('pages.assessmentBuilder.appliedClassSuggestionToast', {
        count: picked.length,
        avg: classDifficultySuggestion.avg10,
      })
    );
  };

  // Redirect to create Rubric without opening a new tab, saving draft in sessionStorage
  const handleCreateRubricRedirect = () => {
    try {
      const draft = {
        assessmentFormValues: form.getFieldsValue(true),
        selectedQuestions,
        questionScores,
        currentStep: 1, // Step 2: Ma trận & Gán điểm
        questionDraft: {
          isEditing: Boolean(editingQuestion),
          editQuestionIndex,
          editingQuestionId: editingQuestion?.id,
          formValues: questionForm.getFieldsValue(true),
        },
        savedAt: new Date().toISOString(),
      };
      sessionStorage.setItem('velica_assessment_builder_draft', JSON.stringify(draft));

      const currentUrl = window.location.pathname + window.location.search;
      navigate(`/teacher/rubrics/create?returnUrl=${encodeURIComponent(currentUrl)}&source=assessment_builder`);
    } catch (e) {
      console.error('Failed to save assessment builder draft:', e);
      navigate(ROUTE_PATHS.TEACHER.RUBRICS_CREATE);
    }
  };

  const loadedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (loadedIdRef.current === (id || 'new')) return;
    loadedIdRef.current = id || 'new';

    const init = async () => {
      const [clsList, sylList, qList, allAsm, rList, subList] = await Promise.all([
        mockService.getClasses(),
        mockService.getSyllabi(),
        mockService.getQuestions(),
        mockService.getAssessments(),
        mockService.getRubricPresets(),
        mockService.getSubmissions(),
      ]);
      setClasses(clsList);
      setSyllabi(sylList);
      setAllAssessments(allAsm);
      setAllSubmissions(subList);
      setBankQuestions(qList);
      setRubricPresets(rList);

      if (id) {
        const found = allAsm.find((a) => a.id === id);
        if (found) {
          setIsLocked(found.status === ASSESSMENT_STATUS.PUBLISHED);
          const foundClass = clsList.find((c) => c.id === found.classId);
          const foundSyllabus = sylList.find((s) => s.id === foundClass?.syllabusId);
          const initialCategory = found.category || foundSyllabus?.assessments?.[0]?.category || t('pages.assessmentBuilder.defaultCategory');
          const categoryWeight = foundSyllabus?.assessments?.find((a) => a.category === initialCategory)?.weight || found.weight || 20;

          const defaultWindow = getDefaultExamWindow();
          form.setFieldsValue({
            title: found.title,
            classId: found.classId,
            category: initialCategory,
            type: found.type,
            weight: categoryWeight,
            instructions: found.instructions,
            description: found.description,
            maxScore: 10,
            scoreScale: 10,
            timeLimitMinutes: found.timeLimitMinutes || 45,
            startTime: found.startTime || defaultWindow.startTime,
            endTime: found.endTime || defaultWindow.endTime,
            maxAttempts: found.maxAttempts || 1,
            shuffleQuestions: found.shuffleQuestions ?? true,
            shuffleAnswers: found.shuffleAnswers ?? true,
            submissionMode: 'ONLINE_TEXT',
            allowedFileExtensions: ['.pdf', '.docx', '.zip'],
            maxFileSizeMB: 25,
            requireFullscreen: found.requireFullscreen ?? false,
            enableProctoring: found.enableProctoring ?? true,
            cloMappings: found.cloMappings || [
              { cloId: 'clo-1', weightPercent: 50 },
              { cloId: 'clo-2', weightPercent: 50 },
            ],
          });

          // Populate selected questions
          const matched = qList.filter((q) => found.questionIds?.includes(q.id));
          const initialPicked = matched.length > 0 ? matched : qList.slice(0, 4);
          setSelectedQuestions(initialPicked);

          // Setup initial question scores
          const scores: Record<string, number> = {};
          initialPicked.forEach((q) => {
            scores[q.id] = q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.5;
          });
          setQuestionScores(scores);
        }
      } else {
        // Defaults for new assessment
        const newClassId = queryClassId || clsList[0]?.id;
        const newClass = clsList.find((c) => c.id === newClassId);
        const newSyllabus = sylList.find((s) => s.id === newClass?.syllabusId);
        const firstCategory = newSyllabus?.assessments?.[0];

        const defaultWindow = getDefaultExamWindow();
        form.setFieldsValue({
          title: '',
          classId: newClassId,
          category: firstCategory?.category || t('pages.assessmentBuilder.defaultCategory'),
          type: ASSESSMENT_TYPE.MIDTERM,
          weight: firstCategory?.weight || 20,
          maxScore: 10,
          scoreScale: 10,
          timeLimitMinutes: 45,
          startTime: defaultWindow.startTime,
          endTime: defaultWindow.endTime,
          maxAttempts: 1,
          shuffleQuestions: true,
          shuffleAnswers: true,
          submissionMode: 'ONLINE_TEXT',
          allowedFileExtensions: ['.pdf', '.docx', '.zip'],
          maxFileSizeMB: 25,
          requireFullscreen: false,
          enableProctoring: true,
          cloMappings: [
            { cloId: 'clo-1', weightPercent: 50 },
            { cloId: 'clo-2', weightPercent: 50 },
          ],
        });
        // Check if prefilled from Random Exam Generator
        let prefilledLoaded = false;
        try {
          const prefillRaw = localStorage.getItem('velica_builder_prefill');
          if (prefillRaw) {
            const prefill = JSON.parse(prefillRaw);
            localStorage.removeItem('velica_builder_prefill');
            if (prefill.questions && prefill.questions.length > 0) {
              setSelectedQuestions(prefill.questions);
              if (prefill.scores) setQuestionScores(prefill.scores);
              prefilledLoaded = true;
              message.success(
                t('pages.assessmentBuilder.prefillSuccess', { count: prefill.questions.length })
              );
            }
          }
        } catch {
          // ignore
        }

        if (!prefilledLoaded) {
          const initialPicked = qList.slice(0, 4);
          setSelectedQuestions(initialPicked);
          const scores: Record<string, number> = {};
          initialPicked.forEach((q) => {
            scores[q.id] = q.type === QUESTION_TYPE.ESSAY ? 4.0 : 2.0;
          });
          setQuestionScores(scores);
        }
      }

      // Check if returning from Rubric Creator (via round-trip navigation)
      const appliedRubricId = searchParams.get('appliedRubricId');
      const isCancelledRubric = searchParams.get('cancelledRubric');

      if (appliedRubricId || isCancelledRubric) {
        try {
          const draftRaw = sessionStorage.getItem('velica_assessment_builder_draft');
          if (draftRaw) {
            const draft = JSON.parse(draftRaw);
            sessionStorage.removeItem('velica_assessment_builder_draft');

            if (draft.assessmentFormValues) {
              form.setFieldsValue(draft.assessmentFormValues);
            }
            if (draft.selectedQuestions) {
              setSelectedQuestions(draft.selectedQuestions);
            }
            if (draft.questionScores) {
              setQuestionScores(draft.questionScores);
            }
            if (typeof draft.currentStep === 'number') {
              setCurrentStep(draft.currentStep);
            }

            // Restore Question Modal & Draft values
            if (draft.questionDraft) {
              const qd = draft.questionDraft;
              setQuestionModalTab('compose');
              setQuestionModalOpen(true);

              if (qd.isEditing) {
                const matched = (draft.selectedQuestions || []).find((q: Question) => q.id === qd.editingQuestionId);
                setEditingQuestion(matched || null);
                setEditQuestionIndex(qd.editQuestionIndex);
              } else {
                setEditingQuestion(null);
                setEditQuestionIndex(null);
              }

              // Hydrate questionForm fields
              questionForm.setFieldsValue(qd.formValues);

              if (appliedRubricId) {
                const targetRubric = rList.find((r) => r.id === appliedRubricId);
                questionForm.setFieldsValue({
                  gradingConfig: {
                    evaluationType: EVALUATION_TYPE.RUBRIC,
                    rubricId: appliedRubricId,
                    rubricDetail: targetRubric,
                  },
                });
                message.success(
                  t('pages.assessmentBuilder.rubricAppliedSuccess', {
                    title: targetRubric?.title || t('pages.assessmentBuilder.newRubricFallback'),
                  })
                );
              } else if (isCancelledRubric) {
                message.info(t('pages.assessmentBuilder.rubricCancelledInfo'));
              }
            }

            // Clean query parameters from URL so F5 doesn't re-trigger
            navigate(window.location.pathname + (id ? '' : queryClassId ? `?classId=${queryClassId}` : ''), {
              replace: true,
            });
          }
        } catch (err) {
          console.error('Error hydrating draft from sessionStorage:', err);
        }
      }
    };
    init();
  }, [id, form, queryClassId, searchParams, navigate]);

  // Handle Type Change Defaults (e.g., Homework should relax security)
  useEffect(() => {
    if (watchedType === ASSESSMENT_TYPE.HOMEWORK) {
      // Relax proctoring and fullscreen for homework
      const cur = form.getFieldsValue();
      if (cur.enableProctoring !== false || cur.requireFullscreen) {
        form.setFieldsValue({
          enableProctoring: false,
          requireFullscreen: false,
          timeLimitMinutes: 0, // No countdown limit for homework
        });
      }
    }
  }, [watchedType, form]);

  // Compute total allocated points from individual questions
  const totalAllocatedScore = selectedQuestions.reduce((acc, q) => {
    return acc + (questionScores[q.id] || (q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0));
  }, 0);

  // Question Bank filtering (exclude hidden questions per UC39)
  const filteredBankQuestions = bankQuestions.filter((q) => {
    if (q.isHidden) return false;
    if (bankSearch.trim()) {
      const s = bankSearch.toLowerCase();
      const matchContent = q.content.toLowerCase().includes(s);
      const matchLesson = (q.lessonTitle || '').toLowerCase().includes(s);
      if (!matchContent && !matchLesson) return false;
    }
    if (bankDifficultyFilter !== 'ALL' && q.difficulty !== bankDifficultyFilter) {
      return false;
    }
    if (bankTypeFilter !== 'ALL' && q.type !== bankTypeFilter) {
      return false;
    }
    if (bankCloFilter !== 'ALL' && getQuestionClo(q) !== bankCloFilter) {
      return false;
    }
    const isSelected = selectedQuestions.some((item) => item.id === q.id);
    if (bankStatusFilter === 'UNSELECTED' && isSelected) return false;
    if (bankStatusFilter === 'SELECTED' && !isSelected) return false;
    return true;
  });

  const paginatedBankQuestions = filteredBankQuestions.slice(
    (bankPage - 1) * bankPageSize,
    bankPage * bankPageSize
  );

  // Selected questions filtering
  const filteredSelectedQuestions = selectedQuestions.filter((q) => {
    if (selectedSearch.trim()) {
      const s = selectedSearch.toLowerCase();
      if (!q.content.toLowerCase().includes(s)) return false;
    }
    if (selectedTypeFilter !== 'ALL' && q.type !== selectedTypeFilter) {
      return false;
    }
    return true;
  });

  const paginatedSelectedQuestions = filteredSelectedQuestions.slice(
    (selectedPage - 1) * selectedPageSize,
    selectedPage * selectedPageSize
  );

  // Matrix metrics
  const difficultyMatrix = {
    EASY: selectedQuestions.filter((q) => q.difficulty === 'EASY').length,
    MEDIUM: selectedQuestions.filter((q) => q.difficulty === 'MEDIUM').length,
    HARD: selectedQuestions.filter((q) => q.difficulty === 'HARD').length,
    VERY_HARD: selectedQuestions.filter((q) => q.difficulty === 'VERY_HARD').length,
  };

  const typeMatrix = {
    MCQ: selectedQuestions.filter((q) => q.type === QUESTION_TYPE.MCQ).length,
    MULTI_CHOICE: selectedQuestions.filter((q) => q.type === QUESTION_TYPE.MULTI_CHOICE).length,
    TRUE_FALSE: selectedQuestions.filter((q) => q.type === QUESTION_TYPE.TRUE_FALSE).length,
    FILL_BLANK: selectedQuestions.filter((q) => q.type === QUESTION_TYPE.FILL_BLANK).length,
    ESSAY: selectedQuestions.filter((q) => q.type === QUESTION_TYPE.ESSAY).length,
  };

  const cloMatrix = {
    CLO1: selectedQuestions.filter((q) => getQuestionClo(q) === 'CLO1').length,
    CLO2: selectedQuestions.filter((q) => getQuestionClo(q) === 'CLO2').length,
    CLO3: selectedQuestions.filter((q) => getQuestionClo(q) === 'CLO3').length,
  };

  const handleNext = async () => {
    try {
      if (currentStep === 0) {
        await form.validateFields(['title', 'classId', 'category', 'type']);
        const titleVal = form.getFieldValue('title');
        if (!titleVal || !titleVal.trim()) {
          message.error(t('pages.assessmentBuilder.titleRequiredErr'));
          return;
        }
        setCurrentStep(1);
        return;
      }

      if (currentStep === 1) {
        if (selectedQuestions.length === 0) {
          message.error(t('pages.assessmentBuilder.minOneQuestionErr'));
          return;
        }

        const totalAllocatedScore = selectedQuestions.reduce(
          (acc, q) => acc + (questionScores[q.id] || (q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.5)),
          0
        );

        if (Math.abs(totalAllocatedScore - targetMaxScore) > 0.1) {
          const maxScoreLabel = `${targetMaxScore}${t('common.pointsUnit')}`;
          Modal.confirm({
            title: t('pages.assessmentBuilder.scoreMismatchTitle'),
            icon: <AlertTriangle className="text-amber-500" size={22} />,
            content: (
              <div>
                <p className="mb-2">
                  {t('pages.assessmentBuilder.scoreMismatchTotalPrefix')}{' '}
                  <strong>
                    {totalAllocatedScore.toFixed(1)}
                    {t('common.pointsUnit')}
                  </strong>
                  {t('pages.assessmentBuilder.scoreMismatchDiffMiddle')}{' '}
                  <strong className="text-amber-600">
                    {Math.abs(totalAllocatedScore - targetMaxScore).toFixed(1)}
                    {t('common.pointsUnit')}
                  </strong>{' '}
                  {t('pages.assessmentBuilder.scoreMismatchTargetMiddle')}{' '}
                  <strong>{maxScoreLabel}</strong>.
                </p>
                <p className="text-xs text-muted-color mb-0">
                  {t('pages.assessmentBuilder.scoreMismatchHint', { max: maxScoreLabel })}
                </p>
              </div>
            ),
            okText: t('pages.assessmentBuilder.scoreMismatchOk', { max: maxScoreLabel }),
            cancelText: t('pages.assessmentBuilder.scoreMismatchCancel'),
            okButtonProps: { type: 'primary' },
            onOk: () => {
              handleEqualizeScores();
              setCurrentStep(2);
            },
            onCancel: () => {
              setCurrentStep(2);
            },
          });
          return;
        }

        setCurrentStep(2);
        return;
      }

      setCurrentStep((prev) => prev + 1);
    } catch (err: any) {
      if (err && typeof err === 'object' && 'errorFields' in err && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const firstErr = err.errorFields[0];
        message.error(firstErr?.errors?.[0] || t('pages.assessmentBuilder.publishRequiredFieldsErr'));
        try {
          form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
        } catch {
          // ignore
        }
      }
    }
  };

  const handlePrev = () => {
    setCurrentStep((prev) => prev - 1);
  };

  // Quick action: Chia đều điểm cho các câu hỏi
  const handleEqualizeScores = () => {
    if (selectedQuestions.length === 0) return;
    const equalVal = Number((targetMaxScore / selectedQuestions.length).toFixed(2));
    const newScores: Record<string, number> = {};
    selectedQuestions.forEach((q) => {
      newScores[q.id] = equalVal;
    });
    setQuestionScores(newScores);
    message.success(t('pages.assessmentBuilder.equalizeSuccess', { score: equalVal }));
  };

  // Quick action: Standard defaults (MCQ 1pt, Essay 4pt)
  const handleStandardScoreAllocation = () => {
    const newScores: Record<string, number> = {};
    selectedQuestions.forEach((q) => {
      newScores[q.id] = q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0;
    });
    setQuestionScores(newScores);
    message.success(t('pages.assessmentBuilder.standardScoreSuccess'));
  };

  // Quick action: Quy chuẩn tổng điểm về 10đ hoặc 100đ theo tỷ lệ hiện tại
  const handleScaleScoreProportionally = (target: number) => {
    if (selectedQuestions.length === 0) return;
    const currentTotal = selectedQuestions.reduce((sum, q) => sum + (questionScores[q.id] || 1), 0);
    if (currentTotal <= 0) return;
    const ratio = target / currentTotal;
    const nextScores: Record<string, number> = {};
    let allocated = 0;
    selectedQuestions.forEach((q, i) => {
      if (i === selectedQuestions.length - 1) {
        nextScores[q.id] = Number((target - allocated).toFixed(2));
      } else {
        const val = Number(((questionScores[q.id] || 1) * ratio).toFixed(2));
        nextScores[q.id] = val;
        allocated += val;
      }
    });
    setQuestionScores(nextScores);
    message.success(t('pages.assessmentBuilder.scaleScoreSuccess', { target }));
  };

  // Swap question: Open replacement modal from bank excluding selected ones
  const handleOpenSwapModal = (index: number, q: Question) => {
    if (isLocked) {
      message.warning(t('pages.assessmentBuilder.lockedWarning'));
      return;
    }
    setSwapModalState({
      open: true,
      questionIndex: index,
      targetQuestion: q,
    });
  };

  const handleSelectSwapQuestion = (replacement: Question) => {
    if (swapModalState.questionIndex === null || !swapModalState.targetQuestion) return;
    const index = swapModalState.questionIndex;
    const targetQ = swapModalState.targetQuestion;

    const updated = [...selectedQuestions];
    updated[index] = replacement;
    setSelectedQuestions(updated);

    // Keep point value
    setQuestionScores((prev) => {
      const next = { ...prev };
      const score = prev[targetQ.id] || (targetQ.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0);
      next[replacement.id] = score;
      delete next[targetQ.id];
      return next;
    });

    setSwapModalState({ open: false, questionIndex: null, targetQuestion: null });
    message.success(t('pages.assessmentBuilder.swapQuestionSuccess', { index: index + 1 }));
  };

  // Inline Add: Quick pick from question bank
  const handleInlineAddFromBank = (q: Question) => {
    if (isLocked) return;
    if (selectedQuestions.some((item) => item.id === q.id)) {
      message.warning(t('pages.assessmentBuilder.alreadyInExamWarn'));
      return;
    }
    setSelectedQuestions((prev) => [...prev, q]);
    setQuestionScores((prev) => ({
      ...prev,
      [q.id]: q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0,
    }));
    message.success(t('pages.assessmentBuilder.inlineAddSuccess'));
  };

  // Inline Add: Soạn câu hỏi mới trực tiếp
  const handleSaveInlineComposedQuestion = async () => {
    try {
      const values = await inlineComposeForm.validateFields();
      const newId = `q-inline-${Date.now()}`;

      let options = undefined;
      if (values.type === QUESTION_TYPE.MCQ || values.type === QUESTION_TYPE.MULTI_CHOICE) {
        const rawOpts = values.options || [];
        if (rawOpts.length < 2) {
          message.error(t('pages.assessmentBuilder.mcqMinOptionsErr'));
          return;
        }
        const formatted = rawOpts.map((opt: any, oIdx: number) => ({
          id: `opt-${oIdx + 1}`,
          text: opt.text || '',
          isCorrect: Boolean(opt.isCorrect),
        }));
        const correctCount = formatted.filter((o: any) => o.isCorrect).length;

        if (values.type === QUESTION_TYPE.MCQ) {
          if (correctCount !== 1) {
            message.error(t('pages.assessmentBuilder.mcqExactOneCorrectErr'));
            return;
          }
        } else {
          if (correctCount < 1) {
            message.error(t('pages.assessmentBuilder.multiMinOneCorrectErr'));
            return;
          }
        }
        options = formatted;
      } else if (values.type === QUESTION_TYPE.TRUE_FALSE) {
        if (!values.tfCorrect) {
          message.error(t('pages.assessmentBuilder.tfRequiredErr'));
          return;
        }
        options = [
          { id: 'opt-tf-1', text: t('pages.assessmentBuilder.tfTrueLabel'), isCorrect: values.tfCorrect === 'TRUE' },
          { id: 'opt-tf-2', text: t('pages.assessmentBuilder.tfFalseLabel'), isCorrect: values.tfCorrect === 'FALSE' },
        ];
      }

      const now = new Date().toISOString();
      const targetRubric = values.rubricId ? rubricPresets.find((r) => r.id === values.rubricId) : undefined;
      const newQ: Question = {
        id: newId,
        content: values.content,
        type: values.type,
        difficulty: values.difficulty || 'MEDIUM',
        cloId: values.cloId || 'CLO1',
        options,
        explanation:
          values.explanation ||
          (targetRubric ? t('pages.assessmentBuilder.byRubricPrefix', { title: targetRubric.title }) : ''),
        rubricId: values.rubricId || undefined,
        gradingConfig: values.rubricId
          ? {
              evaluationType: EVALUATION_TYPE.RUBRIC,
              rubricId: values.rubricId,
              rubricDetail: targetRubric,
              manualGuideline: values.explanation || '',
            }
          : {
              evaluationType: EVALUATION_TYPE.MANUAL_GUIDELINE,
              manualGuideline: values.explanation || '',
            },
        submissionFormat: SubmissionFormat.PLAINTEXT,
        createdAt: now,
        updatedAt: now,
      };

      setSelectedQuestions((prev) => [...prev, newQ]);
      setQuestionScores((prev) => ({
        ...prev,
        [newId]: values.points || (values.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0),
      }));

      inlineComposeForm.resetFields();
      message.success(t('pages.assessmentBuilder.inlineComposeSuccess'));
    } catch {
      // Form validation failed
    }
  };

  const handleAutoGenerateQuestions = () => {
    const shuffled = [...bankQuestions].sort(() => 0.5 - Math.random());
    const count = 5;
    const picked = shuffled.slice(0, count);
    setSelectedQuestions(picked);

    const scores: Record<string, number> = {};
    picked.forEach((q) => {
      scores[q.id] = q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.5;
    });
    setQuestionScores(scores);
    message.success(t('pages.assessmentBuilder.autoGenerateSuccess', { count: picked.length }));
  };

  const handleRemoveAllSelected = () => {
    if (isLocked) {
      message.warning(t('pages.assessmentBuilder.lockedWarning'));
      return;
    }
    setSelectedQuestions([]);
    setQuestionScores({});
    message.info(t('pages.assessmentBuilder.clearAllInfo'));
  };

  const handleSelectAllCurrentPage = () => {
    if (isLocked) return;
    const newItems = paginatedBankQuestions.filter(
      (bq) => !selectedQuestions.some((sq) => sq.id === bq.id)
    );
    if (newItems.length === 0) {
      message.info(t('pages.assessmentBuilder.pageAllSelectedInfo'));
      return;
    }
    setSelectedQuestions((prev) => [...prev, ...newItems]);
    const nextScores = { ...questionScores };
    newItems.forEach((q) => {
      nextScores[q.id] = q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.5;
    });
    setQuestionScores(nextScores);
    message.success(t('pages.assessmentBuilder.selectPageSuccess', { count: newItems.length }));
  };

  const handleDeselectAllCurrentPage = () => {
    if (isLocked) return;
    const pageIds = paginatedBankQuestions.map((q) => q.id);
    setSelectedQuestions((prev) => prev.filter((q) => !pageIds.includes(q.id)));
    const nextScores = { ...questionScores };
    pageIds.forEach((id) => delete nextScores[id]);
    setQuestionScores(nextScores);
    message.info(t('pages.assessmentBuilder.deselectPageInfo'));
  };

  const handleResetBankFilters = () => {
    setBankSearch('');
    setBankDifficultyFilter('ALL');
    setBankTypeFilter('ALL');
    setBankCloFilter('ALL');
    setBankStatusFilter('ALL');
    setBankPage(1);
  };

  const handleToggleSelectQuestion = (q: Question) => {
    if (isLocked) {
      message.warning(t('pages.assessmentBuilder.lockedWarning'));
      return;
    }
    const exists = selectedQuestions.some((item) => item.id === q.id);
    if (exists) {
      setSelectedQuestions(selectedQuestions.filter((item) => item.id !== q.id));
      const nextScores = { ...questionScores };
      delete nextScores[q.id];
      setQuestionScores(nextScores);
    } else {
      setSelectedQuestions([...selectedQuestions, q]);
      setQuestionScores({
        ...questionScores,
        [q.id]: q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.5,
      });
    }
  };

  const handleUpdateQuestionScore = (questionId: string, val: number | null) => {
    setQuestionScores((prev) => ({
      ...prev,
      [questionId]: val || 0,
    }));
  };

  const handleOpenAddQuestion = () => {
    if (isLocked) {
      message.warning(t('pages.assessmentBuilder.lockedWarning'));
      return;
    }
    setShowInlineAdd(true);
    setTimeout(() => {
      const el = document.getElementById('velica-inline-add-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  const handleAssignRubricToQuestion = (questionId: string, rubricId: string | null) => {
    if (isLocked) {
      message.warning(t('pages.assessmentBuilder.lockedWarning'));
      return;
    }
    setSelectedQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== questionId) return q;
        if (!rubricId) {
          return {
            ...q,
            rubricId: undefined,
            gradingConfig: {
              ...q.gradingConfig,
              evaluationType: EVALUATION_TYPE.MANUAL_GUIDELINE,
              rubricId: undefined,
              rubricDetail: undefined,
              manualGuideline: q.gradingConfig?.manualGuideline || q.explanation || '',
            },
          };
        }
        const targetRubric = rubricPresets.find((r) => r.id === rubricId);
        return {
          ...q,
          rubricId,
          gradingConfig: {
            ...q.gradingConfig,
            evaluationType: EVALUATION_TYPE.RUBRIC,
            rubricId,
            rubricDetail: targetRubric,
            manualGuideline: q.gradingConfig?.manualGuideline || q.explanation || '',
          },
        };
      })
    );
    if (rubricId) {
      const target = rubricPresets.find((r) => r.id === rubricId);
      message.success(
        t('pages.assessmentBuilder.assignRubricSuccess', { title: target?.title || '' })
      );
    } else {
      message.info(t('pages.assessmentBuilder.removeRubricInfo'));
    }
  };

  const handleOpenEditQuestion = (q: Question, index: number) => {
    if (isLocked) {
      message.warning(t('pages.assessmentBuilder.lockedWarning'));
      return;
    }
    setEditingQuestion(q);
    setEditQuestionIndex(index);
    questionForm.resetFields();
    const isTF = q.type === QUESTION_TYPE.TRUE_FALSE;
    const tfCorrectVal = isTF && q.options ? (q.options[0]?.isCorrect ? 'TRUE' : 'FALSE') : 'TRUE';

    // Resolve grading config
    let initialGradingConfig: QuestionGradingConfig = {
      evaluationType: EVALUATION_TYPE.MANUAL_GUIDELINE,
      manualGuideline: q.explanation || '',
      rubricId: q.rubricId,
    };

    if (q.gradingConfig) {
      initialGradingConfig = { ...q.gradingConfig };
    } else if (q.rubricId) {
      initialGradingConfig = {
        evaluationType: EVALUATION_TYPE.RUBRIC,
        rubricId: q.rubricId,
        manualGuideline: q.explanation || '',
      };
    } else {
      initialGradingConfig = {
        evaluationType: EVALUATION_TYPE.MANUAL_GUIDELINE,
        manualGuideline: q.explanation || '',
      };
    }

    if (initialGradingConfig.rubricId) {
      const foundRubric = rubricPresets.find((r) => r.id === initialGradingConfig.rubricId);
      if (foundRubric) {
        initialGradingConfig.rubricDetail = foundRubric;
      }
    }

    questionForm.setFieldsValue({
      type: q.type || QUESTION_TYPE.MCQ,
      difficulty: q.difficulty || 'MEDIUM',
      cloId: q.cloId || getQuestionClo(q),
      points: questionScores[q.id] || (q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0),
      content: q.content || '',
      imageUrl: q.imageUrl || '',
      explanation: q.explanation || '',
      tfCorrect: tfCorrectVal,
      submissionFormat: q.submissionFormat || SubmissionFormat.PLAINTEXT,
      fileConstraint: {
        allowedExtensions: q.fileConstraint?.allowedExtensions || ['.pdf', '.docx', '.zip'],
        maxFileSizeMb: q.fileConstraint?.maxFileSizeMb || 10,
        maxFilesCount: q.fileConstraint?.maxFilesCount || 1,
      },
      gradingConfig: initialGradingConfig,
      options:
        q.options && q.options.length > 0
          ? q.options.map((opt, i) => ({
              id: opt.id || `opt-${i + 1}`,
              text: opt.text,
              isCorrect: opt.isCorrect,
            }))
          : [
              { id: 'opt-1', text: '', isCorrect: true },
              { id: 'opt-2', text: '', isCorrect: false },
              { id: 'opt-3', text: '', isCorrect: false },
              { id: 'opt-4', text: '', isCorrect: false },
            ],
    });
    setQuestionModalTab('compose');
    setQuestionModalOpen(true);
  };

  const handleAddOption = () => {
    const opts = questionForm.getFieldValue('options') || [];
    questionForm.setFieldsValue({
      options: [
        ...opts,
        { id: `opt-${opts.length + 1}`, text: '', isCorrect: false },
      ],
    });
  };

  const handleInsertMathSnippet = (snippet: string) => {
    const current = questionForm.getFieldValue('content') || '';
    questionForm.setFieldsValue({
      content: current ? `${current} ${snippet}` : snippet,
    });
  };

  const handleSaveQuestion = async () => {
    try {
      const values = await questionForm.validateFields();
      const score = Number(values.points) || (values.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0);

      let finalOptions: QuestionOption[] | undefined = undefined;
      if (values.type === QUESTION_TYPE.MCQ || values.type === QUESTION_TYPE.MULTI_CHOICE) {
        const rawOpts = values.options || [];
        if (rawOpts.length < 2) {
          message.error(t('pages.assessmentBuilder.mcqMinOptionsErr'));
          return;
        }
        const formattedOpts: QuestionOption[] = rawOpts.map((opt: any, idx: number) => ({
          id: opt.id || `opt-${idx + 1}`,
          text: opt.text || '',
          isCorrect: !!opt.isCorrect,
        }));
        const correctCount = formattedOpts.filter((opt) => opt.isCorrect).length;
        if (values.type === QUESTION_TYPE.MCQ) {
          if (correctCount !== 1) {
            message.error(t('pages.assessmentBuilder.mcqExactOneCorrectErr'));
            return;
          }
        } else {
          if (correctCount < 1) {
            message.error(t('pages.assessmentBuilder.multiMinOneCorrectErr'));
            return;
          }
        }
        finalOptions = formattedOpts;
      } else if (values.type === QUESTION_TYPE.TRUE_FALSE) {
        finalOptions = [
          { id: 'opt-tf-1', text: t('pages.assessmentBuilder.tfTrueLabel'), isCorrect: values.tfCorrect === 'TRUE' },
          { id: 'opt-tf-2', text: t('pages.assessmentBuilder.tfFalseLabel'), isCorrect: values.tfCorrect === 'FALSE' },
        ];
      }

      let essaySubmissionFormat: SubmissionFormat | undefined = undefined;
      let essayFileConstraint: FileConstraintConfig | undefined = undefined;
      let essayGradingConfig: QuestionGradingConfig | undefined = undefined;
      let finalExplanation: string | undefined = values.explanation || undefined;
      let finalRubricId: string | undefined = undefined;

      if (values.type === QUESTION_TYPE.ESSAY) {
        essaySubmissionFormat = SubmissionFormat.PLAINTEXT;

        const evalType: EvaluationType =
          values.gradingConfig?.evaluationType || EVALUATION_TYPE.MANUAL_GUIDELINE;

        if (evalType === EVALUATION_TYPE.RUBRIC) {
          const selectedR = rubricPresets.find((r) => r.id === values.gradingConfig?.rubricId);
          finalRubricId = values.gradingConfig?.rubricId;
          essayGradingConfig = {
            evaluationType: EVALUATION_TYPE.RUBRIC,
            rubricId: finalRubricId,
            rubricDetail: selectedR,
          };
          if (selectedR) {
            finalExplanation = t('pages.assessmentBuilder.byRubricWithCriteria', {
              title: selectedR.title,
              count: selectedR.criteria.length,
            });
          }
        } else {
          const manualText = values.gradingConfig?.manualGuideline || values.explanation || '';
          essayGradingConfig = {
            evaluationType: EVALUATION_TYPE.MANUAL_GUIDELINE,
            manualGuideline: manualText,
          };
          finalExplanation = manualText;
        }
      }

      if (editingQuestion) {
        // Edit existing question
        const updatedQ: Question = {
          ...editingQuestion,
          content: values.content,
          type: values.type,
          difficulty: values.difficulty,
          cloId: values.cloId,
          imageUrl: values.imageUrl || undefined,
          explanation: finalExplanation,
          rubricId: finalRubricId,
          gradingConfig: essayGradingConfig,
          options: finalOptions,
          submissionFormat: essaySubmissionFormat,
          fileConstraint: essayFileConstraint,
          updatedAt: new Date().toISOString(),
        };

        setSelectedQuestions((prev) =>
          prev.map((item, idx) =>
            idx === editQuestionIndex || item.id === editingQuestion.id ? updatedQ : item
          )
        );
        setQuestionScores((prev) => ({
          ...prev,
          [editingQuestion.id]: score,
        }));
        message.success(t('pages.assessmentBuilder.updateQuestionSuccess'));
      } else {
        // Create new question
        const newQ: Question = {
          id: `q-custom-${Date.now()}`,
          content: values.content,
          type: values.type,
          difficulty: values.difficulty,
          cloId: values.cloId,
          imageUrl: values.imageUrl || undefined,
          explanation: finalExplanation,
          rubricId: finalRubricId,
          gradingConfig: essayGradingConfig,
          options: finalOptions,
          submissionFormat: essaySubmissionFormat,
          fileConstraint: essayFileConstraint,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        setSelectedQuestions((prev) => [...prev, newQ]);
        setQuestionScores((prev) => ({
          ...prev,
          [newQ.id]: score,
        }));
        setBankQuestions((prev) => [newQ, ...prev]);
        message.success(t('pages.assessmentBuilder.addCustomQuestionSuccess'));
      }

      setQuestionModalOpen(false);
      setEditingQuestion(null);
      setEditQuestionIndex(null);
    } catch {
      // validation error
    }
  };

  const renderQuestionForm = (isEdit: boolean) => (
    <div className="py-2">
      {isEdit ? (
        <div className="d-flex items-center gap-2 mb-3 p-2.5 bg-light-brand border border-brand rounded-2 text-xs text-brand-color">
          <Lightbulb size={16} className="flex-shrink-0" />
          <span>{t('pages.assessmentBuilder.editQuestionBanner')}</span>
        </div>
      ) : (
        <div className="d-flex items-center gap-2 mb-3 p-2.5 bg-light rounded-2 text-xs text-muted-color border">
          <Lightbulb size={15} className="text-brand-color flex-shrink-0" />
          <span>{t('pages.assessmentBuilder.newQuestionBanner')}</span>
        </div>
      )}

      <Form form={questionForm} layout="vertical">
        <Row gutter={12}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="type" label={t('pages.assessmentBuilder.questionTypeLabel')} rules={[{ required: true }]}>
              <Select
                options={[
                  { label: t('categories.questionTypes.MCQ'), value: QUESTION_TYPE.MCQ },
                  { label: t('categories.questionTypes.MULTI_CHOICE'), value: QUESTION_TYPE.MULTI_CHOICE },
                  { label: t('categories.questionTypes.TRUE_FALSE'), value: QUESTION_TYPE.TRUE_FALSE },
                  { label: t('categories.questionTypes.ESSAY'), value: QUESTION_TYPE.ESSAY },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="difficulty" label={t('pages.assessmentBuilder.bloomLevelLabel')} rules={[{ required: true }]}>
              <Select
                options={[
                  { label: t('categories.difficulties.EASY'), value: 'EASY' },
                  { label: t('categories.difficulties.MEDIUM'), value: 'MEDIUM' },
                  { label: t('categories.difficulties.HARD'), value: 'HARD' },
                  { label: t('categories.difficulties.VERY_HARD'), value: 'VERY_HARD' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="cloId" label={t('pages.assessmentBuilder.cloLabel')} rules={[{ required: true }]}>
              <Select
                options={[
                  { label: t('pages.assessmentBuilder.clo1Opt'), value: 'CLO1' },
                  { label: t('pages.assessmentBuilder.clo2Opt'), value: 'CLO2' },
                  { label: t('pages.assessmentBuilder.clo3Opt'), value: 'CLO3' },
                  { label: t('pages.assessmentBuilder.clo4Opt'), value: 'CLO4' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="points" label={t('pages.assessmentBuilder.questionPointsLabel')} rules={[{ required: true }]}>
              <InputNumber min={0.25} max={10} step={0.25} addonAfter={t('common.pointsUnit')} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="content"
          label={t('pages.assessmentBuilder.questionContentLabel')}
          rules={[{ required: true, message: t('pages.assessmentBuilder.questionContentReq') }]}
        >
          <Input.TextArea
            rows={3}
            placeholder={t('pages.assessmentBuilder.questionContentPlaceholder')}
          />
        </Form.Item>

        <MathFormulaToolbar onInsert={handleInsertMathSnippet} />

        {watchedQuestionContent && (
          <div className="mb-3 p-2.5 rounded-2 bg-light border">
            <div className="text-2xs text-muted-color font-semibold mb-1">{t('pages.assessmentBuilder.formulaPreviewLabel')}</div>
            <div className="text-sm font-semibold text-primary-color">
              <MathRenderer content={watchedQuestionContent} />
            </div>
          </div>
        )}

        {/* Image Attachment with Direct Upload */}
        <div className="mb-3 p-3 bg-light rounded-2 border">
          <div className="d-flex items-center justify-between flex-wrap gap-2 mb-2">
            <span className="text-xs font-semibold text-primary-color d-inline-flex items-center gap-1.5">
              <ImageIcon size={15} className="text-brand-color" />
              {t('pages.assessmentBuilder.diagramOptionalLabel')}
            </span>
            <div className="d-flex items-center gap-2">
              <input
                type="file"
                ref={questionImageInputRef}
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleQuestionImageUpload}
              />
              <Button
                size="small"
                icon={<UploadCloud size={13} />}
                onClick={() => questionImageInputRef.current?.click()}
                className="velica-btn-action text-xs"
              >
                {t('pages.assessmentBuilder.uploadImageBtn')}
              </Button>
              {watchedQuestionImageUrl && (
                <Button
                  size="small"
                  danger
                  type="text"
                  icon={<Trash2 size={13} />}
                  onClick={() => questionForm.setFieldValue('imageUrl', '')}
                  className="p-0 h-auto text-xs"
                >
                  {t('pages.assessmentBuilder.removeImageBtn')}
                </Button>
              )}
            </div>
          </div>

          <Form.Item name="imageUrl" noStyle>
            <Input
              placeholder={t('pages.assessmentBuilder.questionImageUrlPlaceholder')}
              prefix={<ImageIcon size={14} className="text-muted-color" />}
              allowClear
              className="mb-2"
            />
          </Form.Item>

          {watchedQuestionImageUrl && (
            <div className="mt-2 p-2 bg-white rounded border d-flex items-center gap-3">
              <Image
                src={watchedQuestionImageUrl}
                alt={t('pages.assessmentBuilder.diagramAlt')}
                style={{ maxHeight: 90, maxWidth: 160, objectFit: 'contain' }}
                className="rounded shadow-xs"
              />
              <div className="text-xs text-muted-color">
                <div className="fw-semibold text-primary-color mb-0.5">{t('pages.assessmentBuilder.imageAttachedTitle')}</div>
                <div>{t('pages.assessmentBuilder.imageAttachedDesc')}</div>
              </div>
            </div>
          )}
        </div>

        {(watchedQuestionType === QUESTION_TYPE.MCQ || watchedQuestionType === QUESTION_TYPE.MULTI_CHOICE) && (
          <div className="mb-3 p-3 bg-white border rounded-2">
            <div className="d-flex items-center justify-between mb-2">
              <span className="font-semibold text-sm text-primary-color">
                {t('pages.assessmentBuilder.optionsListHeading', {
                  hint:
                    watchedQuestionType === QUESTION_TYPE.MCQ
                      ? t('pages.assessmentBuilder.optionsHintMcq')
                      : t('pages.assessmentBuilder.optionsHintMulti'),
                })}
              </span>
              <Button size="small" type="dashed" icon={<Plus size={13} />} onClick={handleAddOption}>
                {t('pages.assessmentBuilder.addOptionBtn')}
              </Button>
            </div>

            <Form.List name="options">
              {(fields, { remove }) => {
                const isMCQ = watchedQuestionType === QUESTION_TYPE.MCQ;
                return (
                  <div className="d-flex flex-col gap-2">
                    {fields.map((field, index) => (
                      <div key={field.key} className="d-flex items-center gap-2">
                        <span
                          className="font-bold text-xs bg-light py-1.5 border text-secondary-color"
                          style={{
                            width: 28,
                            textAlign: 'center',
                            borderRadius: isMCQ ? '50%' : 4,
                          }}
                        >
                          {String.fromCharCode(65 + index)}
                        </span>
                        <Form.Item
                          {...field}
                          name={[field.name, 'text']}
                          noStyle
                          rules={[{ required: true, message: t('pages.assessmentBuilder.optionTextReq') }]}
                        >
                          <Input
                            placeholder={t('pages.assessmentBuilder.optionTextPlaceholder', {
                              letter: String.fromCharCode(65 + index),
                            })}
                            className="flex-1"
                          />
                        </Form.Item>

                        {isMCQ ? (
                          <Form.Item
                            noStyle
                            shouldUpdate={(prev, cur) =>
                              prev.options?.[field.name]?.isCorrect !== cur.options?.[field.name]?.isCorrect
                            }
                          >
                            {({ getFieldValue, setFieldsValue }) => {
                              const opts = getFieldValue('options') || [];
                              const isChecked = Boolean(opts[field.name]?.isCorrect);
                              return (
                                <Radio
                                  checked={isChecked}
                                  onChange={() => {
                                    const nextOpts = opts.map((o: any, idx: number) => ({
                                      ...o,
                                      isCorrect: idx === field.name,
                                    }));
                                    setFieldsValue({ options: nextOpts });
                                  }}
                                >
                                  <span className="text-xs font-semibold text-emerald-700">{t('pages.assessmentBuilder.correctMark')}</span>
                                </Radio>
                              );
                            }}
                          </Form.Item>
                        ) : (
                          <Form.Item
                            {...field}
                            name={[field.name, 'isCorrect']}
                            valuePropName="checked"
                            noStyle
                          >
                            <Checkbox>
                              <span className="text-xs font-semibold text-blue-700">{t('pages.assessmentBuilder.correctMark')}</span>
                            </Checkbox>
                          </Form.Item>
                        )}

                        {fields.length > 2 && (
                          <Button
                            size="small"
                            type="text"
                            danger
                            icon={<Trash2 size={13} />}
                            onClick={() => remove(field.name)}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                );
              }}
            </Form.List>
          </div>
        )}

        {watchedQuestionType === QUESTION_TYPE.TRUE_FALSE && (
          <Form.Item name="tfCorrect" label={t('pages.assessmentBuilder.tfCorrectLabel')} rules={[{ required: true }]}>
            <Radio.Group>
              <Radio.Button value="TRUE">{t('pages.assessmentBuilder.tfTrueLabel')}</Radio.Button>
              <Radio.Button value="FALSE">{t('pages.assessmentBuilder.tfFalseLabel')}</Radio.Button>
            </Radio.Group>
          </Form.Item>
        )}


        {/* Essay Evaluation & Grading Guideline Config */}
        {watchedQuestionType === QUESTION_TYPE.ESSAY ? (
          <div className="mb-3 p-3 bg-light rounded-3 border">
            <div className="d-flex items-center justify-between flex-wrap gap-2 mb-1">
              <div className="font-semibold text-sm text-primary-color d-flex items-center gap-2">
                <Award size={16} className="text-brand-color" />
                {t('pages.assessmentBuilder.essayGradingHeader')}
              </div>
              <Tag color={watchedEvaluationType === EVALUATION_TYPE.RUBRIC ? 'purple' : 'blue'} className="m-0 font-medium text-xs">
                {watchedEvaluationType === EVALUATION_TYPE.RUBRIC
                  ? t('pages.assessmentBuilder.essayModeRubricTag')
                  : t('pages.assessmentBuilder.essayModeManualTag')}
              </Tag>
            </div>
            <div className="text-xs text-muted-color mb-3">
              {t('pages.assessmentBuilder.essayGradingSub')}
            </div>

            {/* Mode Selector */}
            <Form.Item name={['gradingConfig', 'evaluationType']} className="mb-3">
              <Radio.Group className="w-100">
                <Row gutter={[12, 12]}>
                  <Col xs={24} sm={12}>
                    <div
                      className={`p-2.5 border rounded-2 cursor-pointer transition-all d-flex items-center gap-2 ${
                        watchedEvaluationType === EVALUATION_TYPE.MANUAL_GUIDELINE
                          ? 'border-primary bg-white shadow-xs'
                          : 'bg-white'
                      }`}
                      onClick={() =>
                        questionForm.setFieldValue(['gradingConfig', 'evaluationType'], EVALUATION_TYPE.MANUAL_GUIDELINE)
                      }
                    >
                      <Radio value={EVALUATION_TYPE.MANUAL_GUIDELINE} className="font-semibold text-xs">
                        {t('pages.assessmentBuilder.evalManualOption')}
                      </Radio>
                    </div>
                  </Col>

                  <Col xs={24} sm={12}>
                    <div
                      className={`p-2.5 border rounded-2 cursor-pointer transition-all d-flex items-center gap-2 ${
                        watchedEvaluationType === EVALUATION_TYPE.RUBRIC
                          ? 'border-primary bg-white shadow-xs'
                          : 'bg-white'
                      }`}
                      onClick={() =>
                        questionForm.setFieldValue(['gradingConfig', 'evaluationType'], EVALUATION_TYPE.RUBRIC)
                      }
                    >
                      <Radio value={EVALUATION_TYPE.RUBRIC} className="font-semibold text-xs">
                        {t('pages.assessmentBuilder.evalRubricOption')}
                      </Radio>
                    </div>
                  </Col>
                </Row>
              </Radio.Group>
            </Form.Item>

            {/* Mode 1: Manual Guideline */}
            {watchedEvaluationType === EVALUATION_TYPE.MANUAL_GUIDELINE && (
              <div className="p-3 bg-white rounded-2 border">
                <Form.Item
                  name={['gradingConfig', 'manualGuideline']}
                  label={
                    <span className="text-xs font-semibold text-primary-color">
                      {t('pages.assessmentBuilder.manualGuidelineLabel')}
                    </span>
                  }
                  style={{ marginBottom: 24 }}
                  tooltip={t('pages.assessmentBuilder.manualGuidelineTooltip')}
                >
                  <Input.TextArea
                    rows={4}
                    maxLength={2000}
                    showCount
                    placeholder={t('pages.assessmentBuilder.rubricGuidelinePlaceholder')}
                  />
                </Form.Item>
                <div
                  className="d-flex items-center justify-between text-2xs text-muted-color pt-2"
                  style={{ clear: 'both', marginTop: 12, borderTop: '1px dashed #f0f0f0' }}
                >
                  <span>{t('pages.assessmentBuilder.latexSupportNote')}</span>
                  <Button
                    size="small"
                    type="link"
                    className="p-0 h-auto text-2xs text-brand-color font-medium"
                    onClick={() => {
                      const cur = questionForm.getFieldValue(['gradingConfig', 'manualGuideline']) || '';
                      const sample = `${cur ? cur + '\n' : ''}${t('pages.assessmentBuilder.sampleBaremeTemplate')}`;
                      questionForm.setFieldValue(['gradingConfig', 'manualGuideline'], sample);
                    }}
                  >
                    {t('pages.assessmentBuilder.insertSampleBaremeBtn')}
                  </Button>
                </div>
              </div>
            )}

            {/* Mode 2: Preset Rubric */}
            {watchedEvaluationType === EVALUATION_TYPE.RUBRIC && (
              <div className="p-3 bg-white rounded-2 border">
                <div className="d-flex items-center justify-between flex-wrap gap-2 mb-2">
                  <span className="text-xs font-semibold text-primary-color">
                    {t('pages.assessmentBuilder.selectRubricLabel')}
                  </span>
                  <Space size="small">
                    <Button
                      size="small"
                      type="link"
                      icon={<Eye size={13} />}
                      disabled={!watchedRubricId}
                      className="p-0 h-auto text-xs"
                      onClick={() => {
                        const target = rubricPresets.find((r) => r.id === watchedRubricId);
                        if (target) {
                          setActivePreviewRubric(target);
                          setPreviewRubricModalOpen(true);
                        }
                      }}
                    >
                      {t('pages.assessmentBuilder.previewMatrixBtn')}
                    </Button>
                    <Divider type="vertical" className="m-0" />
                    <Button
                      size="small"
                      type="link"
                      icon={<Plus size={13} />}
                      className="p-0 h-auto text-xs font-semibold text-brand-color"
                      onClick={handleCreateRubricRedirect}
                      title={t('pages.assessmentBuilder.createNewRubricTitle')}
                    >
                      {t('pages.assessmentBuilder.createNewRubricBtn')}
                    </Button>
                    <Divider type="vertical" className="m-0" />
                    <Tooltip title={t('pages.assessmentBuilder.refreshRubricTooltip')}>
                      <Button
                        size="small"
                        type="text"
                        icon={<RefreshCw size={12} />}
                        onClick={refreshRubricPresets}
                      />
                    </Tooltip>
                  </Space>
                </div>

                <Form.Item
                  name={['gradingConfig', 'rubricId']}
                  rules={[{ required: true, message: t('pages.assessmentBuilder.rubricRequiredErr') }]}
                  className="mb-2"
                >
                  <Select
                    showSearch
                    placeholder={t('pages.assessmentBuilder.rubricSelectPlaceholder')}
                    optionFilterProp="label"
                    options={rubricPresets.map((r) => ({
                      value: r.id,
                      label: t('pages.assessmentBuilder.rubricOptionLabel', {
                        title: r.title,
                        count: r.criteria?.length || 0,
                        subject: r.courseSubjectId || t('pages.assessmentBuilder.generalSubject'),
                      }),
                    }))}
                  />
                </Form.Item>

                {/* Card Preview when a Rubric is selected */}
                {selectedRubric ? (
                  <div className="mt-2.5 p-3 rounded-2 border bg-light-brand" style={{ borderColor: 'var(--velica-primary-light, #93c5fd)' }}>
                    <div className="d-flex items-start justify-between flex-wrap gap-2 mb-2">
                      <div>
                        <div className="d-flex items-center gap-2">
                          <Award size={16} className="text-brand-color flex-shrink-0" />
                          <strong className="text-xs text-brand-color">{selectedRubric.title}</strong>
                        </div>
                        {selectedRubric.description && (
                          <div className="text-2xs text-muted-color mt-0.5 ps-4">
                            {selectedRubric.description}
                          </div>
                        )}
                      </div>
                      <Space size={6}>
                        <Tag color="purple" className="m-0 font-medium text-2xs">
                          {t('pages.assessmentBuilder.criteriaCountTag', { count: selectedRubric.criteria.length })}
                        </Tag>
                        <Tag color="blue" className="m-0 font-medium text-2xs">
                          {t('pages.assessmentBuilder.rubricScaleTag', { score: selectedRubric.totalMaxScore })}
                        </Tag>
                        <Button
                          size="small"
                          type="text"
                          danger
                          icon={<Trash2 size={12} />}
                          className="p-0 h-auto text-2xs ms-1"
                          onClick={() => questionForm.setFieldValue(['gradingConfig', 'rubricId'], undefined)}
                        >
                          {t('pages.assessmentBuilder.unselectBtn')}
                        </Button>
                      </Space>
                    </div>

                    <div className="text-2xs font-bold text-secondary-color text-uppercase mb-1.5 ps-1">
                      {t('pages.assessmentBuilder.criteriaBreakdownHeading')}
                    </div>
                    <div className="d-flex flex-col gap-1.5">
                      {selectedRubric.criteria.map((crit, cIdx) => (
                        <div
                          key={crit.id}
                          className="p-2 bg-white rounded border d-flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="d-flex items-center gap-2 min-w-0 flex-1">
                            <span className="font-bold text-2xs text-secondary-color bg-light px-1.5 py-0.5 rounded border">
                              #{cIdx + 1}
                            </span>
                            <span className="font-medium text-primary-color text-truncate">
                              {crit.name || crit.title}
                            </span>
                          </div>
                          <div className="d-flex items-center gap-2 flex-shrink-0">
                            <Tag color="cyan" className="m-0 font-semibold text-2xs">
                              {crit.weightPercent}%
                            </Tag>
                            <span className="text-2xs text-muted-color">
                              {t('pages.assessmentBuilder.maxCriteriaPoints', {
                                points: crit.maxPoints ?? ((selectedRubric.totalMaxScore * crit.weightPercent) / 100).toFixed(1),
                              })}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 text-center text-xs text-muted-color bg-light rounded border border-dashed">
                    {t('pages.assessmentBuilder.noRubricSelectedEmpty')}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <Form.Item name="explanation" label={t('pages.assessmentBuilder.explanationLabel')}>
            <Input.TextArea rows={2} placeholder={t('pages.assessmentBuilder.answerExplanationPlaceholder')} />
          </Form.Item>
        )}
      </Form>
    </div>
  );

  const getDerivedSubmissionSettings = () => {
    return {
      submissionMode: 'ONLINE_TEXT' as const,
      allowedFileExtensions: [] as string[],
      maxFileSizeMB: 0,
    };
  };

  const handleSaveDraft = async () => {
    const values = form.getFieldsValue(true);
    const selectedClass = classes.find((c) => c.id === values.classId);
    const derived = getDerivedSubmissionSettings();

    const payload: Partial<Assessment> = {
      ...values,
      className: selectedClass?.name,
      totalQuestions: selectedQuestions.length,
      questionIds: selectedQuestions.map((q) => q.id),
      status: ASSESSMENT_STATUS.DRAFT,
      submissionMode: derived.submissionMode,
      allowedFileExtensions: derived.allowedFileExtensions,
      maxFileSizeMB: derived.maxFileSizeMB,
      requireFullscreen: values.requireFullscreen ?? false,
      enableProctoring: values.enableProctoring ?? true,
      timeLimitMinutes: values.timeLimitMinutes || 45,
      startTime: values.startTime || null,
      endTime: values.endTime || null,
    };

    try {
      if (id) {
        await mockService.updateAssessment(id, payload);
        notifySuccess(t('pages.assessmentBuilder.saveDraftSuccess'));
      } else {
        await mockService.createAssessment({
          ...payload,
          createdBy: mockService.getCurrentUser().fullName,
        } as Assessment);
        notifySuccess(t('pages.assessmentBuilder.createDraftSuccess'));
      }
      navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS);
    } catch (err) {
      notifyError(err, t('pages.assessmentBuilder.saveDraftErr'));
    }
  };

  const handlePublishNow = async () => {
    try {
      await form.validateFields();
    } catch (err: any) {
      const firstErr = err?.errorFields?.[0];
      const errFieldName = String(firstErr?.name?.[0] || '');
      message.error(firstErr?.errors?.[0] || t('pages.assessmentBuilder.publishRequiredFieldsErr'));
      if (['startTime', 'endTime', 'timeLimitMinutes'].includes(errFieldName)) {
        setCurrentStep(2);
      } else {
        setCurrentStep(0);
      }
      if (firstErr?.name) {
        window.setTimeout(() => {
          try {
            form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center', focus: true });
          } catch {
            // ignore
          }
        }, 80);
      }
      return;
    }

    if (selectedQuestions.length === 0) {
      message.error(t('pages.assessmentBuilder.publishNoQuestionsErr'));
      setCurrentStep(1);
      return;
    }

    const values = form.getFieldsValue(true);

    if (!values.startTime || !values.endTime) {
      message.error(t('pages.assessmentBuilder.publishMissingWindowErr'));
      setCurrentStep(2);
      return;
    }

    const start = dayjs(values.startTime);
    const end = dayjs(values.endTime);
    const nowMinute = dayjs().startOf('minute');
    if (!start.isValid() || !end.isValid()) {
      message.error(t('pages.assessmentBuilder.windowInvalidFormat'));
      setCurrentStep(2);
      return;
    }
    if (!isLocked && start.isBefore(nowMinute)) {
      message.error(t('pages.assessmentBuilder.windowStartInPast'));
      setCurrentStep(2);
      return;
    }
    if (!isLocked && !end.isAfter(nowMinute)) {
      message.error(t('pages.assessmentBuilder.windowEndInPast'));
      setCurrentStep(2);
      return;
    }
    if (end.diff(start, 'minute') <= 0) {
      message.error(t('pages.assessmentBuilder.windowEndBeforeStart'));
      setCurrentStep(2);
      return;
    }

    const totalAllocatedScore = selectedQuestions.reduce(
      (acc, q) => acc + (questionScores[q.id] || (q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.5)),
      0
    );

    const executePublish = async () => {
      const selectedClass = classes.find((c) => c.id === values.classId);
      const derived = getDerivedSubmissionSettings();

      const payload: Partial<Assessment> = {
        ...values,
        className: selectedClass?.name,
        totalQuestions: selectedQuestions.length,
        questionIds: selectedQuestions.map((q) => q.id),
        status: ASSESSMENT_STATUS.PUBLISHED,
        submissionMode: derived.submissionMode,
        allowedFileExtensions: derived.allowedFileExtensions,
        maxFileSizeMB: derived.maxFileSizeMB,
        requireFullscreen: values.requireFullscreen ?? false,
        enableProctoring: values.enableProctoring ?? true,
        timeLimitMinutes: values.timeLimitMinutes || 45,
        startTime: values.startTime || null,
        endTime: values.endTime || null,
      };

      try {
        if (id) {
          await mockService.updateAssessment(id, payload);
          await mockService.publishAssessment(id);
        } else {
          const created = await mockService.createAssessment({
            ...payload,
            createdBy: mockService.getCurrentUser().fullName,
          } as Assessment);
          await mockService.publishAssessment(created.id);
        }

        notifySuccess(t('pages.assessmentBuilder.publishSuccess'));
        navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS);
      } catch (err) {
        notifyError(err, t('pages.assessmentBuilder.publishErr'));
      }
    };

    if (Math.abs(totalAllocatedScore - targetMaxScore) > 0.05) {
      const maxScoreLabel = `${targetMaxScore}${t('common.pointsUnit')}`;
      Modal.confirm({
        title: t('pages.assessmentBuilder.publishMismatchTitle'),
        icon: <AlertTriangle className="text-amber-500" size={22} />,
        content: (
          <div>
            <p className="mb-2">
              {t('pages.assessmentBuilder.publishMismatchPrefix')}{' '}
              <strong>
                {totalAllocatedScore.toFixed(1)}
                {t('common.pointsUnit')}
              </strong>
              {t('pages.assessmentBuilder.publishMismatchMiddle')}{' '}
              <strong>{maxScoreLabel}</strong>.
            </p>
            <p className="text-xs text-muted-color mb-0">
              {t('pages.assessmentBuilder.publishMismatchHint', { max: maxScoreLabel })}
            </p>
          </div>
        ),
        okText: t('pages.assessmentBuilder.publishMismatchOk', { max: maxScoreLabel }),
        cancelText: t('pages.assessmentBuilder.publishMismatchCancel'),
        okButtonProps: { type: 'primary' },
        onOk: () => {
          handleEqualizeScores();
          executePublish();
        },
        onCancel: () => {
          executePublish();
        },
      });
      return;
    }

    await executePublish();
  };

  const stepsItems = [
    { title: t('pages.assessmentBuilder.step1Title') },
    { title: t('pages.assessmentBuilder.step2Title') },
    { title: t('pages.assessmentBuilder.step3Title') },
  ];

  return (
    <div className="animate-fade-in">
      <div className="velica-back-nav-bar">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => navigate(ROUTE_PATHS.TEACHER.ASSESSMENTS)}
          className="velica-back-btn"
        >
          {t('pages.assessmentBuilder.backBtn')}
        </Button>
      </div>

      <div className="velica-page-header">
        <div className="velica-page-header-start">
          <h2 className="velica-page-title">
            {id && id !== 'create'
              ? t('pages.assessments.ctxEdit')
              : t('pages.assessments.actionCreate')}
          </h2>
        </div>
      </div>

      {/* Lock Notice if published */}
      {isLocked && (
        <Alert
          message={t('pages.assessmentBuilder.lockedAlertTitle')}
          description={t('pages.assessmentBuilder.lockedAlertDesc')}
          type="warning"
          showIcon
          icon={<Lock size={16} />}
          className="mb-3 rounded-3"
        />
      )}

      {/* Compact 3-Step Navigator */}
      <Card bordered className="velica-card mb-3" bodyStyle={{ padding: '14px 20px' }}>
        <Steps
          current={currentStep}
          onChange={(step) => {
            if (step === 2 && selectedQuestions.length === 0) {
              message.warning(t('pages.assessmentBuilder.step3RequiresQuestionWarn'));
              return;
            }
            setCurrentStep(step);
          }}
          items={stepsItems}
          className="velica-steps-custom cursor-pointer"
        />
      </Card>

      <Form form={form} layout="vertical">
        {/* PHASE 1: ASSESSMENT INFO & STRUCTURE */}
        {currentStep === 0 && (
          <Card
            bordered
            title={<span className="font-bold text-sm">{t('pages.assessmentBuilder.phase1Title')}</span>}
            className="velica-card"
          >
            <Row gutter={[16, 8]}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="title"
                  label={t('pages.assessmentBuilder.examTitleLabel')}
                  rules={[{ required: true, message: t('pages.assessmentBuilder.examTitleReq') }]}
                >
                  <Input placeholder={t('pages.assessmentBuilder.titlePlaceholder')} />
                </Form.Item>
              </Col>

              <Col xs={24} sm={12} md={6}>
                <Form.Item
                  name="classId"
                  label={t('pages.assessmentBuilder.classLabel')}
                  rules={[{ required: true, message: t('pages.assessmentBuilder.classReq') }]}
                >
                  <Select
                    popupMatchSelectWidth={false}
                    onChange={(clsId) => {
                      const cls = classes.find((c) => c.id === clsId);
                      const syl = syllabi.find((s) => s.id === cls?.syllabusId);
                      const firstCat = syl?.assessments?.[0];
                      if (firstCat) {
                        form.setFieldsValue({
                          category: firstCat.category,
                          weight: firstCat.weight,
                        });
                      }
                    }}
                  >
                    {classes.map((c) => (
                      <Select.Option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>

              <Col xs={24} sm={12} md={6}>
                <Form.Item
                  name="type"
                  label={t('pages.assessmentBuilder.examTypeLabel')}
                  rules={[{ required: true }]}
                >
                  <Select
                    popupMatchSelectWidth={false}
                    options={ASSESSMENT_TYPE_CATALOG.filter((item) => item.value !== ASSESSMENT_TYPE.PRACTICE).map((item) => ({
                      value: item.value,
                      label: t(item.labelKey),
                    }))}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} sm={16}>
                <Form.Item
                  name="category"
                  label={
                    <span className="d-inline-flex items-center gap-2">
                      <span>{t('pages.assessmentBuilder.syllabusCatLabel')}</span>
                      {activeSyllabusAssessmentItem && (
                        <Tag color="blue" className="m-0 text-2xs font-semibold">
                          {activeSyllabusAssessmentItem.weight}%
                        </Tag>
                      )}
                    </span>
                  }
                  rules={[{ required: true, message: t('pages.assessmentBuilder.syllabusCatReq') }]}
                  tooltip={t('pages.assessmentBuilder.syllabusCatTooltip')}
                >
                  <Select
                    placeholder={t('pages.assessmentBuilder.categorySelectPlaceholder')}
                    onChange={(val) => {
                      const match = syllabusAssessmentItems.find((item) => item.category === val);
                      if (match) {
                        form.setFieldsValue({ weight: match.weight });
                      }
                    }}
                  >
                    {syllabusAssessmentItems.map((item, idx) => (
                      <Select.Option key={`${item.category}-${idx}`} value={item.category}>
                        {item.category} ({item.weight}%)
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
                <Form.Item name="weight" hidden>
                  <Input />
                </Form.Item>
              </Col>

              <Col xs={24} sm={8}>
                <Form.Item
                  name="maxScore"
                  label={t('pages.assessmentBuilder.maxScoreLabel')}
                >
                  <InputNumber
                    value={10}
                    disabled
                    addonAfter={t('common.pointsUnit')}
                    className="w-100"
                  />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="instructions" label={t('pages.assessmentBuilder.instructionsLabel')} className="mb-0">
              <Input.TextArea
                rows={3}
                placeholder={t('pages.assessmentBuilder.instructionsPlaceholder')}
              />
            </Form.Item>
          </Card>
        )}

        {/* =========================================================================
            PHASE 2: MA TRẬN CÂU HỎI & GÁN ĐIỂM TỪNG CÂU
           ========================================================================= */}
        {currentStep === 1 && (
          <div className="animate-fade-in">
            {/* Unified Exam Builder Header & Workspace Toolbar */}
            <Card
              bordered
              className="velica-card mb-4"
              bodyStyle={{ padding: '16px 20px' }}
            >
              {/* Row 1: Structure Header & Score Summary */}
              <div
                className="d-flex items-center justify-between flex-wrap pb-3 border-bottom"
                style={{ gap: '10px 16px' }}
              >
                <span className="font-bold text-sm text-primary-color">
                  {t('pages.assessmentBuilder.structureHeader')}
                </span>

                <div className="d-flex items-center flex-wrap" style={{ gap: 10 }}>
                  <span className="velica-toolbar-stat">
                    <span className="font-bold text-slate-800">
                      {t('pages.assessmentBuilder.questionCountShort', { count: selectedQuestions.length })}
                    </span>
                    <span className="text-slate-500">
                      ({t('pages.assessmentBuilder.mcqShort', {
                        count: typeMatrix.MCQ + typeMatrix.MULTI_CHOICE + typeMatrix.TRUE_FALSE + typeMatrix.FILL_BLANK,
                      })}, {t('pages.assessmentBuilder.essayShort', { count: typeMatrix.ESSAY })})
                    </span>
                  </span>

                  <span
                    className={`velica-toolbar-stat ${
                      Math.abs(totalAllocatedScore - targetMaxScore) < 0.01
                        ? 'velica-toolbar-stat-success'
                        : 'velica-toolbar-stat-warning'
                    }`}
                  >
                    <span>
                      {t('pages.assessmentBuilder.totalLabel')} <strong>{totalAllocatedScore.toFixed(1)}</strong> / {targetMaxScore}
                      {t('common.pointsUnit')}
                    </span>
                    <Tag
                      color={Math.abs(totalAllocatedScore - targetMaxScore) < 0.01 ? 'success' : 'warning'}
                      className="m-0 text-2xs font-semibold ms-1"
                    >
                      {Math.abs(totalAllocatedScore - targetMaxScore) < 0.01
                        ? t('pages.assessmentBuilder.matched100')
                        : t('pages.assessmentBuilder.diffBadge', {
                            diff: `${targetMaxScore - totalAllocatedScore > 0 ? '+' : ''}${(targetMaxScore - totalAllocatedScore).toFixed(1)}${t('common.pointsUnit')}`,
                          })}
                    </Tag>
                  </span>

                  {Math.abs(totalAllocatedScore - targetMaxScore) > 0.01 && (
                    <Button
                      size="small"
                      type="link"
                      onClick={handleEqualizeScores}
                      className="p-0 text-xs font-semibold"
                    >
                      {t('pages.assessmentBuilder.autoBalancePointsBtn')}
                    </Button>
                  )}
                </div>
              </div>

              {/* UC49: Class historical difficulty recommendation */}
              {classDifficultySuggestion && (
                <Alert
                  type="info"
                  showIcon
                  icon={<Lightbulb size={16} />}
                  className="mt-3 mb-0"
                  message={
                    <div className="d-flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-semibold">
                        {t('pages.assessmentBuilder.suggestTitle', {
                          exams: classDifficultySuggestion.priorExamCount,
                          avg: classDifficultySuggestion.avg10,
                        })}
                      </span>
                      {!isLocked && (
                        <Button
                          size="small"
                          type="primary"
                          onClick={handleApplyClassSuggestion}
                          className="velica-btn-primary text-xs"
                        >
                          {t('pages.assessmentBuilder.applyClassSuggestionBtn')}
                        </Button>
                      )}
                    </div>
                  }
                  description={
                    <span className="text-xs">
                      {t(classDifficultySuggestion.tierKey)}:{' '}
                      <strong>
                        {classDifficultySuggestion.ratios.EASY}% {t('categories.difficulties.EASY')} •{' '}
                        {classDifficultySuggestion.ratios.MEDIUM}% {t('categories.difficulties.MEDIUM')} •{' '}
                        {classDifficultySuggestion.ratios.HARD}% {t('categories.difficulties.HARD')} •{' '}
                        {classDifficultySuggestion.ratios.VERY_HARD}% {t('categories.difficulties.VERY_HARD')}
                      </strong>
                    </span>
                  }
                />
              )}

              {/* Row 2: Action Toolbar */}
              <div
                className="d-flex items-center justify-between flex-wrap py-3 border-bottom"
                style={{ gap: '10px 12px' }}
              >
                <div className="d-flex items-center flex-wrap" style={{ gap: 8 }}>
                  <Button
                    type="primary"
                    icon={<Plus size={14} />}
                    onClick={handleOpenAddQuestion}
                    className="velica-btn-primary"
                  >
                    {t('pages.assessmentBuilder.addQuestionBtn')}
                  </Button>

                  <Button
                    icon={<Wand2 size={14} />}
                    onClick={() => setRandomGeneratorOpen(true)}
                    className="velica-btn-action"
                  >
                    {t('pages.assessmentBuilder.autoGenerateBtn')}
                  </Button>

                  {!isLocked && (
                    <Button
                      icon={<UploadCloud size={14} />}
                      onClick={() => setImportDraftCsvOpen(true)}
                      className="velica-btn-action"
                    >
                      {t('assessmentBuilder.importCsvDraftBtn')}
                    </Button>
                  )}

                  <Dropdown
                    menu={{
                      items: [
                        {
                          key: 'equal',
                          icon: <Calculator size={14} />,
                          label: t('pages.assessmentBuilder.equalizeOptionLabel', {
                            score: (targetMaxScore / Math.max(1, selectedQuestions.length)).toFixed(2),
                          }),
                          onClick: handleEqualizeScores,
                        },
                        {
                          key: 'standard',
                          icon: <Scale size={14} />,
                          label: t('pages.assessmentBuilder.standardOptionLabel'),
                          onClick: handleStandardScoreAllocation,
                        },
                        {
                          key: 'scale-10',
                          icon: <CheckCircle2 size={14} />,
                          label: t('pages.assessmentBuilder.scale10OptionLabel'),
                          onClick: () => handleScaleScoreProportionally(10),
                        },
                      ],
                    }}
                  >
                    <Button icon={<Scale size={14} />} className="velica-btn-action">
                      {t('pages.assessmentBuilder.scoreAllocationDropdown')}
                    </Button>
                  </Dropdown>

                  <Button
                    icon={<BarChart2 size={14} />}
                    onClick={() => setMatrixModalOpen(true)}
                    className="velica-btn-action"
                  >
                    {t('pages.assessmentBuilder.cloMatrixBtn')}
                  </Button>
                </div>

                {selectedQuestions.length > 0 && (
                  <Popconfirm
                    title={t('pages.assessmentBuilder.clearAllPopconfirmTitle')}
                    description={t('pages.assessmentBuilder.clearAllPopconfirmDesc')}
                    onConfirm={handleRemoveAllSelected}
                    okText={t('pages.assessmentBuilder.clearAllOkBtn')}
                    cancelText={t('common.cancel')}
                    okButtonProps={{ danger: true }}
                  >
                    <Button type="text" danger icon={<Trash2 size={14} />}>
                      {t('pages.assessmentBuilder.clearAllOkBtn')}
                    </Button>
                  </Popconfirm>
                )}
              </div>

              {/* Row 3: Questions List Header & Preview Toggle */}
              <div
                className="d-flex items-center justify-between flex-wrap pt-3"
                style={{ gap: '8px 16px' }}
              >
                <div className="d-flex items-center gap-2 text-xs text-secondary-color">
                  <span className="font-semibold text-primary-color">
                    {t('pages.assessmentBuilder.examQuestionsListTitle')}
                  </span>
                  {selectedQuestions.length > 0 && (
                    <span className="text-muted-color">
                      {t('pages.assessmentBuilder.selectedCountParen', { count: selectedQuestions.length })}
                    </span>
                  )}
                </div>

                <div className="d-flex items-center" style={{ gap: 8 }}>
                  <Switch
                    size="small"
                    checked={showAnswersInList}
                    onChange={setShowAnswersInList}
                  />
                  <span className="text-xs text-secondary-color">
                    {t('pages.assessmentBuilder.showAnswersSwitchLabel')}
                  </span>
                </div>
              </div>
            </Card>

            {/* LIST VIEW: Question structure & score allocation */}
            {(
              <div>
                {selectedQuestions.length === 0 ? (
                  <Card className="text-center py-5 border-dashed border-2 rounded-3 bg-light">
                    <div className="max-w-480 mx-auto py-4">
                      <div className="p-3 bg-primary-subtle rounded-circle d-inline-flex mb-3 text-brand-color">
                        <FileText size={36} />
                      </div>
                      <Title level={4} className="mb-2">
                        {t('pages.assessmentBuilder.emptyExamTitle')}
                      </Title>
                      <Paragraph type="secondary" className="mb-4">
                        {t('pages.assessmentBuilder.emptyExamDesc')}
                      </Paragraph>
                      <Space size="middle">
                        <Button
                          type="primary"
                          icon={<Wand2 size={15} />}
                          onClick={() => setRandomGeneratorOpen(true)}
                          className="velica-btn-primary"
                        >
                          {t('pages.assessmentBuilder.emptyAutoGenerateBtn')}
                        </Button>
                        <Button
                          icon={<Plus size={15} />}
                          onClick={handleOpenAddQuestion}
                          className="velica-btn-action"
                        >
                          {t('pages.assessmentBuilder.emptyAddQuestionBtn')}
                        </Button>
                      </Space>
                    </div>
                  </Card>
                ) : (
                  <div className="d-flex flex-col gap-3">
                    {selectedQuestions.map((q, idx) => {
                      const clo = getQuestionClo(q);
                      const qScore = questionScores[q.id] || (q.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0);

                      return (
                        <Card
                          key={q.id || idx}
                          bordered
                          className="shadow-xs hover-card transition-all"
                          bodyStyle={{ padding: '16px 20px' }}
                        >
                          {/* Card Header Row */}
                          <div className="d-flex items-center justify-between mb-2.5 flex-wrap gap-2 border-bottom pb-2.5">
                            <div className="d-flex items-center gap-1.5 flex-wrap">
                              <span className="velica-badge-index">
                                {t('pages.assessmentBuilder.questionIndexLabel', { index: idx + 1 })}
                              </span>
                              <span className={`velica-badge-pill ${getTypeBadgeClass(q.type)}`}>
                                {getTypeLabel(q.type)}
                              </span>
                              <span className={`velica-badge-pill ${getCloBadgeClass(clo)}`}>
                                {clo}
                              </span>
                              <span className={`velica-badge-pill ${getDifficultyBadgeClass(q.difficulty)}`}>
                                {getDifficultyLabel(q.difficulty)}
                              </span>
                            </div>

                            {/* Points & Actions */}
                            <div className="d-flex items-center gap-2">
                              <div className="velica-score-control">
                                <span className="text-2xs font-semibold text-muted-color">
                                  {t('pages.assessmentBuilder.pointsColon')}
                                </span>
                                <InputNumber
                                  size="small"
                                  min={0.25}
                                  max={10}
                                  step={0.25}
                                  value={qScore}
                                  onChange={(val) => handleUpdateQuestionScore(q.id, val)}
                                  bordered={false}
                                  className="p-0"
                                  style={{ width: 44 }}
                                />
                              </div>

                              <Divider type="vertical" className="m-0 h-16" />

                              <div className="d-flex items-center gap-1">
                                <Tooltip title={t('pages.assessmentBuilder.swapTooltip')}>
                                  <Button
                                    size="small"
                                    type="text"
                                    icon={<RefreshCw size={13} className="text-brand-color" />}
                                    onClick={() => handleOpenSwapModal(idx, q)}
                                    className="text-xs text-brand-color px-2 py-1"
                                  >
                                    {t('pages.assessmentBuilder.swapBtn')}
                                  </Button>
                                </Tooltip>

                                <Tooltip title={t('pages.assessmentBuilder.editInlineTooltip')}>
                                  <Button
                                    size="small"
                                    type="text"
                                    icon={<Edit3 size={13} className="text-brand-color" />}
                                    onClick={() => handleOpenEditQuestion(q, idx)}
                                    className="text-xs text-brand-color px-2 py-1"
                                  >
                                    {t('pages.assessmentBuilder.editShortBtn')}
                                  </Button>
                                </Tooltip>

                                <Tooltip title={t('pages.assessmentBuilder.viewDetailTooltip')}>
                                  <Button
                                    size="small"
                                    type="text"
                                    icon={<Eye size={14} className="text-muted-color" />}
                                    onClick={() => setPreviewQuestion(q)}
                                    className="text-xs text-muted-color px-2 py-1"
                                  >
                                    {t('common.details')}
                                  </Button>
                                </Tooltip>

                                <Tooltip title={t('pages.assessmentBuilder.removeFromExamTooltip')}>
                                  <Button
                                    size="small"
                                    type="text"
                                    danger
                                    icon={<Trash2 size={14} />}
                                    onClick={() => handleToggleSelectQuestion(q)}
                                    className="px-2 py-1"
                                  />
                                </Tooltip>
                              </div>
                            </div>
                          </div>

                          {/* Question Content */}
                          <div className="text-sm font-semibold text-primary-color lh-base mb-2">
                            <MathRenderer content={q.content} />
                          </div>

                          {/* Diagram if available */}
                          {q.imageUrl && (
                            <div className="my-2 p-2 border rounded bg-light text-center">
                              <img
                                src={q.imageUrl}
                                alt={t('pages.assessmentBuilder.diagramAltPreview')}
                                style={{ maxHeight: 180, maxWidth: 420, objectFit: 'contain' }}
                                className="mx-auto border rounded p-1 bg-white"
                              />
                            </div>
                          )}

                          {/* Answer Options */}
                          {q.options && q.options.length > 0 && (
                            <div className="d-flex flex-col gap-1.5 mt-2">
                              {q.options.map((opt, oIdx) => {
                                const isCorrect = opt.isCorrect;
                                const showAsCorrect = showAnswersInList && isCorrect;
                                const isSingleChoice = q.type === QUESTION_TYPE.MCQ;

                                return (
                                  <div
                                    key={opt.id}
                                    className="p-2 rounded-2 border d-flex items-start gap-2 transition-all"
                                    style={{
                                      backgroundColor: showAsCorrect ? '#ecfdf5' : '#ffffff',
                                      borderColor: showAsCorrect ? '#6ee7b7' : '#e2e8f0',
                                      borderWidth: showAsCorrect ? '1.5px' : '1px',
                                      borderStyle: 'solid',
                                    }}
                                  >
                                    <span
                                      style={{
                                        width: 22,
                                        height: 22,
                                        minWidth: 22,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderRadius: isSingleChoice ? '50%' : 4,
                                        fontSize: 12,
                                        fontWeight: 700,
                                        backgroundColor: showAsCorrect ? '#059669' : '#f1f5f9',
                                        color: showAsCorrect ? '#ffffff' : '#475569',
                                        border: showAsCorrect ? '1px solid #047857' : '1px solid #cbd5e1',
                                        flexShrink: 0,
                                        lineHeight: 1,
                                      }}
                                      title={
                                        isSingleChoice
                                          ? t('pages.assessmentBuilder.singleChoiceTitle')
                                          : t('pages.assessmentBuilder.multiChoiceTitle')
                                      }
                                    >
                                      {String.fromCharCode(65 + oIdx)}
                                    </span>
                                    <span
                                      className="text-xs"
                                      style={{
                                        flex: 1,
                                        color: showAsCorrect ? '#064e3b' : 'var(--velica-text-primary, #1e293b)',
                                        fontWeight: showAsCorrect ? 600 : 400,
                                        paddingTop: 1,
                                      }}
                                    >
                                      <MathRenderer content={opt.text} />
                                    </span>
                                    {showAsCorrect && (
                                      <Tag
                                        color={isSingleChoice ? 'success' : 'processing'}
                                        className="m-0 font-semibold text-xs"
                                        style={{
                                          backgroundColor: isSingleChoice ? '#d1fae5' : '#e0f2fe',
                                          color: isSingleChoice ? '#065f46' : '#0369a1',
                                          borderColor: isSingleChoice ? '#6ee7b7' : '#bae6fd',
                                          flexShrink: 0,
                                        }}
                                      >
                                        {t('pages.assessmentBuilder.correctAnswerTag')}
                                      </Tag>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Explanation / Sample Answer / Rubric Indicator (Spaced out with mt-4) */}
                          {(showAnswersInList || q.type === QUESTION_TYPE.ESSAY) && (q.explanation || q.gradingConfig?.rubricId || q.rubricId || q.type === QUESTION_TYPE.ESSAY) && (
                            <div className="mt-4 p-3 bg-sky-50/80 border border-sky-200 rounded-2 text-xs text-sky-950">
                              {q.type === QUESTION_TYPE.ESSAY ? (
                                (() => {
                                  const targetRubric =
                                    q.gradingConfig?.rubricDetail ||
                                    rubricPresets.find(
                                      (r) => r.id === (q.gradingConfig?.rubricId || q.rubricId)
                                    );
                                  const hasRubric = Boolean(targetRubric || q.gradingConfig?.evaluationType === EVALUATION_TYPE.RUBRIC || q.rubricId);

                                  return (
                                    <div>
                                      {hasRubric ? (
                                        <>
                                          <div className="d-flex items-center justify-between flex-wrap gap-2">
                                            <div>
                                              <strong className="text-sky-950">{t('pages.assessmentBuilder.rubricEvalPrefix')}</strong>{' '}
                                              <span className="font-semibold text-brand-color">
                                                {targetRubric?.title ||
                                                  q.explanation?.replace('Theo Rubric: ', '') ||
                                                  t('pages.assessmentBuilder.essayRubricFallback')}
                                              </span>
                                            </div>
                                            <div className="d-flex items-center gap-2">
                                              {targetRubric && (
                                                <Button
                                                  size="small"
                                                  type="link"
                                                  icon={<Eye size={13} />}
                                                  className="p-0 h-auto text-xs font-semibold text-brand-color"
                                                  onClick={() => {
                                                    setActivePreviewRubric(targetRubric);
                                                    setPreviewRubricModalOpen(true);
                                                  }}
                                                >
                                                  {t('pages.assessmentBuilder.viewMatrixWithCount', {
                                                    count: targetRubric.criteria?.length || 3,
                                                  })}
                                                </Button>
                                              )}
                                              <Dropdown
                                                menu={{
                                                  items: [
                                                    ...rubricPresets.map((r) => ({
                                                      key: r.id,
                                                      label: t('pages.assessmentBuilder.rubricCriteriaShort', {
                                                        title: r.title,
                                                        count: r.criteria?.length || 0,
                                                      }),
                                                      icon: <Award size={13} />,
                                                      onClick: () => handleAssignRubricToQuestion(q.id, r.id),
                                                    })),
                                                    { type: 'divider' },
                                                    {
                                                      key: 'unassign',
                                                      label: t('pages.assessmentBuilder.unassignRubricMenu'),
                                                      danger: true,
                                                      icon: <X size={13} />,
                                                      onClick: () => handleAssignRubricToQuestion(q.id, null),
                                                    },
                                                  ],
                                                }}
                                              >
                                                <Button size="small" type="dashed" className="text-xs">
                                                  {t('pages.assessmentBuilder.swapOrRemoveRubricBtn')}
                                                </Button>
                                              </Dropdown>
                                            </div>
                                          </div>
                                          {targetRubric?.criteria && (
                                            <div className="d-flex flex-wrap gap-1.5 mt-2">
                                              {targetRubric.criteria.map((c) => (
                                                <Tag key={c.id} color="blue" className="text-2xs m-0">
                                                  {c.name || c.title}: <strong>{c.weightPercent}%</strong>
                                                </Tag>
                                              ))}
                                            </div>
                                          )}
                                        </>
                                      ) : (
                                        <div>
                                          <div className="d-flex items-center justify-between flex-wrap gap-2">
                                            <div className="d-flex items-center gap-2">
                                              <Lightbulb size={16} className="text-amber-500 flex-shrink-0" />
                                              <div>
                                                <strong className="text-sky-950">{t('pages.assessmentBuilder.gradingCriteriaPrefix')}</strong>{' '}
                                                <span className="text-slate-700">{t('pages.assessmentBuilder.manualGuidelineShort')}</span>
                                                <span className="text-muted-color ms-1 text-2xs">{t('pages.assessmentBuilder.noRubricTag')}</span>
                                              </div>
                                            </div>
                                            <Dropdown
                                              menu={{
                                                items: [
                                                  ...rubricPresets.map((r) => ({
                                                    key: r.id,
                                                    label: t('pages.assessmentBuilder.rubricCriteriaShort', {
                                                      title: r.title,
                                                      count: r.criteria?.length || 0,
                                                    }),
                                                    icon: <Award size={13} />,
                                                    onClick: () => handleAssignRubricToQuestion(q.id, r.id),
                                                  })),
                                                  { type: 'divider' },
                                                  {
                                                    key: 'create_rubric',
                                                    label: t('pages.assessmentBuilder.createRubricInBankMenu'),
                                                    icon: <Plus size={13} />,
                                                    onClick: handleCreateRubricRedirect,
                                                  },
                                                ],
                                              }}
                                            >
                                              <Button size="small" type="primary" ghost icon={<Award size={13} />} className="text-xs">
                                                {t('pages.assessmentBuilder.assignRubricBtn')}
                                              </Button>
                                            </Dropdown>
                                          </div>
                                          {q.explanation && (
                                            <div className="mt-2 text-xs text-slate-700 bg-white p-2 rounded border">
                                              <MathRenderer content={q.gradingConfig?.manualGuideline || q.explanation} />
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()
                              ) : (
                                <div>
                                  <strong className="text-sky-950">{t('pages.assessmentBuilder.solutionDetailPrefix')}</strong>{' '}
                                  <MathRenderer content={q.explanation || ''} />
                                </div>
                              )}
                            </div>
                          )}

                        </Card>
                      );
                    })}

                    {/* Khung Thêm câu hỏi nằm ngay dưới cùng của câu hỏi cuối */}
                    <div id="velica-inline-add-section" className="mt-2">
                      {!showInlineAdd ? (
                        <Button
                          type="dashed"
                          block
                          size="large"
                          icon={<Plus size={16} />}
                          onClick={() => {
                            setShowInlineAdd(true);
                            setInlineAddTab('bank');
                          }}
                          className="w-100 d-flex items-center justify-center gap-2"
                          style={{
                            height: 48,
                            borderRadius: 8,
                            borderColor: '#cbd5e1',
                            backgroundColor: '#f8fafc',
                            color: '#102A43',
                            fontWeight: 600,
                            fontSize: 14,
                          }}
                        >
                          {t('pages.assessmentBuilder.addInlinePromptBtn')}
                        </Button>
                      ) : (
                        <Card
                          bordered
                          className="shadow-sm border-2"
                          style={{ borderColor: '#6366f1', borderRadius: 8, backgroundColor: '#ffffff' }}
                          title={
                            <div className="d-flex items-center justify-between flex-wrap gap-2 py-1">
                              <span className="font-bold text-sm text-primary-color">
                                {t('pages.assessmentBuilder.inlineAddCardTitle')}
                              </span>
                              <div className="d-flex items-center gap-2">
                                <Segmented
                                  value={inlineAddTab}
                                  onChange={(val) => setInlineAddTab(val as 'bank' | 'compose')}
                                  options={[
                                    { label: t('pages.assessmentBuilder.inlineTabBank'), value: 'bank', icon: <Database size={13} className="me-1" /> },
                                    { label: t('pages.assessmentBuilder.inlineTabCompose'), value: 'compose', icon: <FileText size={13} className="me-1" /> },
                                  ]}
                                />
                                <Button
                                  size="small"
                                  type="text"
                                  icon={<X size={15} />}
                                  onClick={() => setShowInlineAdd(false)}
                                  className="text-muted-color"
                                  title={t('pages.assessmentBuilder.closeInlineAddTitle')}
                                />
                              </div>
                            </div>
                          }
                        >
                          {inlineAddTab === 'bank' ? (
                            <div>
                              {/* Filter bar for inline bank picker */}
                              <div className="p-2.5 bg-light rounded-2 border mb-3 d-flex items-center gap-2 flex-wrap">
                                <Input
                                  size="small"
                                  placeholder={t('pages.assessmentBuilder.searchQuestionPlaceholder')}
                                  prefix={<Search size={13} className="text-muted-color" />}
                                  value={bankSearch}
                                  onChange={(e) => setBankSearch(e.target.value)}
                                  style={{ width: 240 }}
                                  allowClear
                                />
                                <Select
                                  size="small"
                                  value={bankDifficultyFilter}
                                  onChange={setBankDifficultyFilter}
                                  style={{ width: 140 }}
                                  options={[
                                    { label: t('pages.assessmentBuilder.allDifficultiesOpt'), value: 'ALL' },
                                    { label: t('categories.difficulties.EASY'), value: 'EASY' },
                                    { label: t('categories.difficulties.MEDIUM'), value: 'MEDIUM' },
                                    { label: t('categories.difficulties.HARD'), value: 'HARD' },
                                    { label: t('categories.difficulties.VERY_HARD'), value: 'VERY_HARD' },
                                  ]}
                                />
                                <Select
                                  size="small"
                                  value={bankCloFilter}
                                  onChange={setBankCloFilter}
                                  style={{ width: 120 }}
                                  options={[
                                    { label: t('pages.assessmentBuilder.allClosOpt'), value: 'ALL' },
                                    { label: 'CLO1', value: 'CLO1' },
                                    { label: 'CLO2', value: 'CLO2' },
                                    { label: 'CLO3', value: 'CLO3' },
                                  ]}
                                />
                                <Select
                                  size="small"
                                  value={bankTypeFilter}
                                  onChange={setBankTypeFilter}
                                  style={{ width: 140 }}
                                  options={[
                                    { label: t('pages.assessmentBuilder.allQuestionTypesOpt'), value: 'ALL' },
                                    { label: t('categories.questionTypes.MCQ'), value: QUESTION_TYPE.MCQ },
                                    { label: t('categories.questionTypes.MULTI_CHOICE'), value: QUESTION_TYPE.MULTI_CHOICE },
                                    { label: t('categories.questionTypes.TRUE_FALSE'), value: QUESTION_TYPE.TRUE_FALSE },
                                    { label: t('categories.questionTypes.ESSAY'), value: QUESTION_TYPE.ESSAY },
                                  ]}
                                />
                              </div>

                              {/* Candidate list from bank */}
                              {(() => {
                                const existingIds = new Set(selectedQuestions.map((q) => q.id));
                                const available = bankQuestions.filter((q) => {
                                  if (existingIds.has(q.id)) return false;
                                  if (bankSearch && !q.content.toLowerCase().includes(bankSearch.toLowerCase())) return false;
                                  if (bankDifficultyFilter !== 'ALL' && q.difficulty !== bankDifficultyFilter) return false;
                                  if (bankCloFilter !== 'ALL' && getQuestionClo(q) !== bankCloFilter) return false;
                                  if (bankTypeFilter !== 'ALL' && q.type !== bankTypeFilter) return false;
                                  return true;
                                });

                                if (available.length === 0) {
                                  return (
                                    <div className="text-center py-4 text-muted-color">
                                      <FileQuestion size={28} className="mb-2 text-slate-400" />
                                      <div className="text-xs">{t('pages.assessmentBuilder.noBankMatchEmpty')}</div>
                                    </div>
                                  );
                                }

                                return (
                                  <div className="d-flex flex-col gap-2" style={{ maxHeight: 360, overflowY: 'auto', paddingRight: 4 }}>
                                    {available.slice(0, 10).map((bq) => (
                                      <div
                                        key={bq.id}
                                        className="p-2.5 bg-light rounded-2 border d-flex items-center justify-between gap-3 hover:bg-slate-100 transition-all"
                                      >
                                        <div className="flex-1 min-w-0">
                                          <div className="d-flex items-center gap-1.5 mb-1.5 flex-wrap">
                                            <span className={`velica-badge-pill ${getTypeBadgeClass(bq.type)}`}>
                                              {getTypeLabel(bq.type)}
                                            </span>
                                            <span className={`velica-badge-pill ${getCloBadgeClass(getQuestionClo(bq))}`}>
                                              {getQuestionClo(bq)}
                                            </span>
                                            <span className={`velica-badge-pill ${getDifficultyBadgeClass(bq.difficulty)}`}>
                                              {getDifficultyLabel(bq.difficulty)}
                                            </span>
                                          </div>
                                          <div className="text-xs font-medium text-primary-color line-clamp-2">
                                            <MathRenderer content={bq.content} />
                                          </div>
                                        </div>
                                        <Button
                                          size="small"
                                          type="primary"
                                          icon={<Plus size={13} />}
                                          onClick={() => handleInlineAddFromBank(bq)}
                                          className="flex-shrink-0"
                                        >
                                          {t('pages.assessmentBuilder.addToExamBtn')}
                                        </Button>
                                      </div>
                                    ))}
                                    {available.length > 10 && (
                                      <div className="text-center text-xs text-muted-color pt-1">
                                        {t('pages.assessmentBuilder.showingTop10Bank', { total: available.length })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            /* Inline Compose New Question */
                            <Form
                              form={inlineComposeForm}
                              layout="vertical"
                              initialValues={{
                                type: QUESTION_TYPE.MCQ,
                                difficulty: 'MEDIUM',
                                cloId: 'CLO1',
                                points: 1.0,
                                content: '',
                                tfCorrect: 'TRUE',
                                options: [
                                  { text: '', isCorrect: true },
                                  { text: '', isCorrect: false },
                                  { text: '', isCorrect: false },
                                  { text: '', isCorrect: false },
                                ],
                              }}
                            >
                              <Row gutter={[12, 12]}>
                                <Col xs={24} md={6}>
                                  <Form.Item name="type" label={t('pages.assessmentBuilder.questionTypeLabel')} rules={[{ required: true }]}>
                                    <Select
                                      options={[
                                        { label: t('pages.assessmentBuilder.inlineTypeMcq'), value: QUESTION_TYPE.MCQ },
                                        { label: t('categories.questionTypes.MULTI_CHOICE'), value: QUESTION_TYPE.MULTI_CHOICE },
                                        { label: t('pages.assessmentBuilder.inlineTypeTf'), value: QUESTION_TYPE.TRUE_FALSE },
                                        { label: t('pages.assessmentBuilder.inlineTypeEssay'), value: QUESTION_TYPE.ESSAY },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={12} md={6}>
                                  <Form.Item name="cloId" label={t('pages.assessmentBuilder.cloLabel')} rules={[{ required: true }]}>
                                    <Select
                                      options={[
                                        { label: t('pages.assessmentBuilder.inlineClo1'), value: 'CLO1' },
                                        { label: t('pages.assessmentBuilder.inlineClo2'), value: 'CLO2' },
                                        { label: t('pages.assessmentBuilder.inlineClo3'), value: 'CLO3' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={12} md={6}>
                                  <Form.Item name="difficulty" label={t('pages.assessmentBuilder.bloomLevelLabel')} rules={[{ required: true }]}>
                                    <Select
                                      options={[
                                        { label: t('pages.assessmentBuilder.inlineDiffEasy'), value: 'EASY' },
                                        { label: t('pages.assessmentBuilder.inlineDiffMedium'), value: 'MEDIUM' },
                                        { label: t('pages.assessmentBuilder.inlineDiffHard'), value: 'HARD' },
                                        { label: t('pages.assessmentBuilder.inlineDiffVeryHard'), value: 'VERY_HARD' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={6}>
                                  <Form.Item name="points" label={t('pages.assessmentBuilder.questionPointsLabel')} rules={[{ required: true }]}>
                                    <InputNumber min={0.25} max={10} step={0.25} addonAfter={t('common.pointsUnit')} className="w-100" />
                                  </Form.Item>
                                </Col>
                              </Row>

                              <Form.Item
                                name="content"
                                label={t('pages.assessmentBuilder.inlineContentLabel')}
                                rules={[{ required: true, message: t('pages.assessmentBuilder.questionContentReq') }]}
                              >
                                <Input.TextArea rows={3} placeholder={t('pages.assessmentBuilder.modalContentPlaceholder')} />
                              </Form.Item>

                              <Form.Item
                                noStyle
                                shouldUpdate={(prev, cur) => prev.type !== cur.type}
                              >
                                {({ getFieldValue }) => {
                                  const cType = getFieldValue('type');
                                  if (cType === QUESTION_TYPE.MCQ || cType === QUESTION_TYPE.MULTI_CHOICE) {
                                    const isMCQ = cType === QUESTION_TYPE.MCQ;
                                    return (
                                      <div className="p-3 bg-light rounded-2 border mb-3">
                                        <div className="text-xs font-semibold text-secondary-color mb-2">
                                          {t('pages.assessmentBuilder.inlineOptionsHeading', {
                                            hint: isMCQ
                                              ? t('pages.assessmentBuilder.inlineHintMcq')
                                              : t('pages.assessmentBuilder.inlineHintMulti'),
                                          })}
                                        </div>
                                        {[0, 1, 2, 3].map((optIdx) => (
                                          <div key={optIdx} className="d-flex items-center gap-2 mb-2">
                                            <span
                                              style={{
                                                width: 24,
                                                height: 24,
                                                fontWeight: 700,
                                                textAlign: 'center',
                                                borderRadius: isMCQ ? '50%' : 4,
                                                border: '1px solid #cbd5e1',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                backgroundColor: '#ffffff',
                                                fontSize: 12,
                                              }}
                                            >
                                              {String.fromCharCode(65 + optIdx)}
                                            </span>
                                            <Form.Item
                                              name={['options', optIdx, 'text']}
                                              className="m-0 flex-1"
                                              rules={[{ required: true, message: t('pages.assessmentBuilder.optionTextReq') }]}
                                            >
                                              <Input
                                                placeholder={t('pages.assessmentBuilder.optionTextPlaceholder', {
                                                  letter: String.fromCharCode(65 + optIdx),
                                                })}
                                              />
                                            </Form.Item>
                                            {isMCQ ? (
                                              <Form.Item
                                                noStyle
                                                shouldUpdate={(prev, cur) =>
                                                  prev.options?.[optIdx]?.isCorrect !== cur.options?.[optIdx]?.isCorrect
                                                }
                                              >
                                                {({ getFieldValue, setFieldsValue }) => {
                                                  const opts = getFieldValue('options') || [];
                                                  const isChecked = Boolean(opts[optIdx]?.isCorrect);
                                                  return (
                                                    <Radio
                                                      checked={isChecked}
                                                      onChange={() => {
                                                        const nextOpts = [0, 1, 2, 3].map((i) => ({
                                                          text: opts[i]?.text || '',
                                                          isCorrect: i === optIdx,
                                                        }));
                                                        setFieldsValue({ options: nextOpts });
                                                      }}
                                                    >
                                                      <span className="text-xs font-semibold text-emerald-700">
                                                        {t('pages.assessmentBuilder.correctMark')}
                                                      </span>
                                                    </Radio>
                                                  );
                                                }}
                                              </Form.Item>
                                            ) : (
                                              <Form.Item name={['options', optIdx, 'isCorrect']} valuePropName="checked" className="m-0">
                                                <Checkbox>
                                                  <span className="text-xs font-semibold text-blue-700">
                                                    {t('pages.assessmentBuilder.correctMark')}
                                                  </span>
                                                </Checkbox>
                                              </Form.Item>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    );
                                  }
                                  if (cType === QUESTION_TYPE.TRUE_FALSE) {
                                    return (
                                      <Form.Item name="tfCorrect" label={t('pages.assessmentBuilder.tfCorrectLabel')} className="mb-3">
                                        <Radio.Group>
                                          <Radio.Button value="TRUE">{t('pages.assessmentBuilder.tfTrueLabel')}</Radio.Button>
                                          <Radio.Button value="FALSE">{t('pages.assessmentBuilder.tfFalseLabel')}</Radio.Button>
                                        </Radio.Group>
                                      </Form.Item>
                                    );
                                  }
                                  return (
                                    <div className="p-3 bg-light rounded-2 border mb-3">
                                      <Form.Item name="explanation" label={t('pages.assessmentBuilder.inlineExplanationLabel')} className="mb-2.5">
                                        <Input.TextArea rows={2} placeholder={t('pages.assessmentBuilder.modalExplanationPlaceholder')} />
                                      </Form.Item>
                                      <Form.Item name="rubricId" label={t('pages.assessmentBuilder.inlineRubricLabel')} className="m-0">
                                        <Select
                                          allowClear
                                          placeholder={t('pages.assessmentBuilder.modalRubricSelectPlaceholder')}
                                          options={rubricPresets.map((r) => ({
                                            value: r.id,
                                            label: t('pages.assessmentBuilder.inlineRubricOption', {
                                              title: r.title,
                                              count: r.criteria?.length || 0,
                                              score: r.totalMaxScore,
                                            }),
                                          }))}
                                        />
                                      </Form.Item>
                                    </div>
                                  );
                                }}
                              </Form.Item>

                              <div className="d-flex justify-end gap-2 pt-2 border-top">
                                <Button onClick={() => setShowInlineAdd(false)}>{t('common.cancel')}</Button>
                                <Button type="primary" icon={<Check size={14} />} onClick={handleSaveInlineComposedQuestion}>
                                  {t('pages.assessmentBuilder.saveAndAddBtn')}
                                </Button>
                              </div>
                            </Form>
                          )}
                        </Card>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Swap Question Modal */}
            <Modal
              centered
              open={swapModalState.open}
              onCancel={() => setSwapModalState({ open: false, questionIndex: null, targetQuestion: null })}
              title={
                <div className="d-flex items-center gap-2">
                  <RefreshCw size={17} className="text-brand-color" />
                  <span className="font-bold text-base">
                    {t('pages.assessmentBuilder.swapModalTitle', {
                      index: swapModalState.questionIndex !== null ? swapModalState.questionIndex + 1 : '',
                    })}
                  </span>
                </div>
              }
              width={760}
              destroyOnClose
              footer={[
                <Button
                  key="close"
                  onClick={() => setSwapModalState({ open: false, questionIndex: null, targetQuestion: null })}
                >
                  {t('common.close')}
                </Button>,
              ]}
            >
              {swapModalState.targetQuestion && (
                <div>
                  {/* Question being replaced */}
                  <div className="p-3 bg-slate-50 border rounded-2 mb-3">
                    <div className="d-flex items-center gap-1.5 mb-2 flex-wrap">
                      <span className="text-2xs font-bold text-muted-color text-uppercase me-1">
                        {t('pages.assessmentBuilder.swapCurrentLabel')}
                      </span>
                      <span className={`velica-badge-pill ${getTypeBadgeClass(swapModalState.targetQuestion.type)}`}>
                        {getTypeLabel(swapModalState.targetQuestion.type)}
                      </span>
                      <span className={`velica-badge-pill ${getCloBadgeClass(getQuestionClo(swapModalState.targetQuestion))}`}>
                        {getQuestionClo(swapModalState.targetQuestion)}
                      </span>
                      <span className={`velica-badge-pill ${getDifficultyBadgeClass(swapModalState.targetQuestion.difficulty)}`}>
                        {getDifficultyLabel(swapModalState.targetQuestion.difficulty)}
                      </span>
                    </div>
                    <div className="text-xs text-primary-color font-medium">
                      <MathRenderer content={swapModalState.targetQuestion.content} />
                    </div>
                  </div>

                  <div className="text-xs font-semibold text-secondary-color mb-2 d-flex items-center justify-between">
                    <span>
                      {t('pages.assessmentBuilder.swapChooseHeading', {
                        diff: getDifficultyLabel(swapModalState.targetQuestion.difficulty),
                      })}
                    </span>
                    <span className="text-muted-color">{t('pages.assessmentBuilder.swapExcludeNote')}</span>
                  </div>

                  {(() => {
                    const currentDiff = swapModalState.targetQuestion.difficulty;
                    const existingIds = new Set(selectedQuestions.map((q) => q.id));
                    const candidates = bankQuestions.filter(
                      (q) => q.id !== swapModalState.targetQuestion?.id && !existingIds.has(q.id) && q.difficulty === currentDiff
                    );

                    if (candidates.length === 0) {
                      return (
                        <div className="text-center py-5 text-muted-color border rounded-2 bg-light">
                          <AlertCircle size={28} className="text-amber-500 mb-2" />
                          <div className="text-sm font-semibold text-primary-color mb-1">
                            {t('pages.assessmentBuilder.swapNoCandidatesTitle', {
                              diff: getDifficultyLabel(currentDiff),
                            })}
                          </div>
                          <div className="text-xs text-muted-color">
                            {t('pages.assessmentBuilder.swapNoCandidatesDesc')}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="d-flex flex-col gap-2" style={{ maxHeight: 380, overflowY: 'auto' }}>
                        {candidates.map((cand) => (
                          <div
                            key={cand.id}
                            className="p-3 border rounded-2 bg-white hover:bg-slate-50 transition-all d-flex items-start justify-between gap-3"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="d-flex items-center gap-1.5 mb-1.5 flex-wrap">
                                <span className={`velica-badge-pill ${getTypeBadgeClass(cand.type)}`}>
                                  {getTypeLabel(cand.type)}
                                </span>
                                <span className={`velica-badge-pill ${getCloBadgeClass(getQuestionClo(cand))}`}>
                                  {getQuestionClo(cand)}
                                </span>
                                <span className={`velica-badge-pill ${getDifficultyBadgeClass(cand.difficulty)}`}>
                                  {getDifficultyLabel(cand.difficulty)}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-primary-color">
                                <MathRenderer content={cand.content} />
                              </div>
                            </div>
                            <Button
                              size="small"
                              type="primary"
                              icon={<Check size={13} />}
                              onClick={() => handleSelectSwapQuestion(cand)}
                              className="flex-shrink-0"
                            >
                              {t('pages.assessmentBuilder.pickThisQuestionBtn')}
                            </Button>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}
            </Modal>

          </div>
        )}

        {/* =========================================================================
            PHASE 3: QUY CHẾ PHÒNG THI, CHUẨN ĐẦU RA CLO & XUẤT BẢN
           ========================================================================= */}
        {currentStep === 2 && (
          <div>
            {/* Clean Top Overview Strip */}
            <Card bordered className="velica-card mb-3" bodyStyle={{ padding: '12px 20px' }}>
              <div className="d-flex items-center justify-between flex-wrap gap-3">
                <div className="d-flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-primary-color">
                    {form.getFieldValue('title') || t('pages.assessmentBuilder.defaultExamTitle')}
                  </span>
                  <Tag color="blue" className="m-0 text-xs font-semibold">
                    {form.getFieldValue('type')
                      ? t(`categories.assessmentTypes.${form.getFieldValue('type')}`)
                      : t('pages.assessmentBuilder.defaultExamTag')}
                  </Tag>
                </div>

                <div className="d-flex items-center gap-3 text-xs text-secondary-color flex-wrap">
                  <span>
                    <strong className="text-primary-color">
                      {t('pages.assessmentBuilder.scaleValueSummary', {
                        count: selectedQuestions.length,
                        max: targetMaxScore,
                      })}
                    </strong>
                  </span>
                  <span className="text-muted-color">|</span>
                  <span>
                    {t('pages.assessmentBuilder.durationMetricLabel')}{' '}
                    <strong className="text-primary-color">
                      {t('pages.assessmentBuilder.minutesValue', { mins: watchedTimeLimit || 45 })}
                    </strong>
                  </span>
                  <span className="text-muted-color">|</span>
                  <span>
                    {t('pages.assessmentBuilder.weightMetricLabel')}{' '}
                    <strong className="text-primary-color">{watchedWeight || 10}%</strong>
                  </span>
                </div>
              </div>
            </Card>

            <Row gutter={[16, 16]}>
              {/* Left Column: Schedule & Security */}
              <Col xs={24} lg={12}>
                {/* Card 1: Exam Window & Time Limit */}
                <Card
                  bordered
                  title={
                    <span className="font-bold text-sm">
                      {t('pages.assessmentBuilder.timingCardTitle')}
                    </span>
                  }
                  className="velica-card mb-4"
                >
                  <Row gutter={[16, 12]}>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="startTime"
                        label={t('pages.assessmentBuilder.startTimeLabel')}
                        dependencies={['endTime']}
                        rules={[
                          { required: true, message: t('pages.assessmentBuilder.startTimeReq') },
                          {
                            validator: (_, value) => {
                              if (!value || isLocked) return Promise.resolve();
                              if (dayjs(value).isBefore(dayjs().startOf('minute'))) {
                                return Promise.reject(new Error(t('pages.assessmentBuilder.windowStartInPast')));
                              }
                              return Promise.resolve();
                            },
                          },
                        ]}
                        tooltip={t('pages.assessmentBuilder.startTimeTooltip')}
                        getValueProps={(val) => ({ value: val ? dayjs(val) : undefined })}
                        normalize={(val) => (val ? (dayjs.isDayjs(val) ? val.toISOString() : val) : null)}
                      >
                        <DatePicker
                          showTime={{ format: 'HH:mm' }}
                          format="YYYY-MM-DD HH:mm"
                          placeholder={t('pages.assessmentBuilder.openTimePlaceholder')}
                          className="w-100"
                          disabledDate={(current) => !isLocked && Boolean(current && current.isBefore(dayjs().startOf('day')))}
                          disabledTime={(date) => (isLocked ? {} : getDisabledDateTime(date, dayjs()))}
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="endTime"
                        label={t('pages.assessmentBuilder.endTimeLabel')}
                        dependencies={['startTime']}
                        rules={[
                          { required: true, message: t('pages.assessmentBuilder.endTimeReq') },
                          ({ getFieldValue }) => ({
                            validator: (_, value) => {
                              if (!value || isLocked) return Promise.resolve();
                              const end = dayjs(value);
                              if (!end.isAfter(dayjs().startOf('minute'))) {
                                return Promise.reject(new Error(t('pages.assessmentBuilder.windowEndInPast')));
                              }
                              const startVal = getFieldValue('startTime');
                              if (startVal && end.diff(dayjs(startVal), 'minute') <= 0) {
                                return Promise.reject(new Error(t('pages.assessmentBuilder.windowEndBeforeStart')));
                              }
                              return Promise.resolve();
                            },
                          }),
                        ]}
                        tooltip={t('pages.assessmentBuilder.endTimeTooltip')}
                        getValueProps={(val) => ({ value: val ? dayjs(val) : undefined })}
                        normalize={(val) => (val ? (dayjs.isDayjs(val) ? val.toISOString() : val) : null)}
                      >
                        <DatePicker
                          showTime={{ format: 'HH:mm' }}
                          format="YYYY-MM-DD HH:mm"
                          placeholder={t('pages.assessmentBuilder.closeTimePlaceholder')}
                          className="w-100"
                          disabledDate={(current) => {
                            if (isLocked || !current) return false;
                            const startDay = watchedStartTime ? dayjs(watchedStartTime) : null;
                            const minDay =
                              startDay && startDay.isAfter(dayjs(), 'day')
                                ? startDay.startOf('day')
                                : dayjs().startOf('day');
                            return current.isBefore(minDay);
                          }}
                          disabledTime={(date) => {
                            if (isLocked) return {};
                            const startDay = watchedStartTime ? dayjs(watchedStartTime) : null;
                            const now = dayjs();
                            const minMoment =
                              startDay && startDay.isAfter(now) ? startDay.add(1, 'minute') : now.add(1, 'minute');
                            return getDisabledDateTime(date, minMoment);
                          }}
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={24}>
                      <Form.Item
                        name="timeLimitMinutes"
                        label={t('pages.assessmentBuilder.timeLimitLabel')}
                        rules={[{ required: true, message: t('pages.assessmentBuilder.timeLimitReq') }]}
                        tooltip={t('pages.assessmentBuilder.timeLimitTooltip')}
                        className="mb-2"
                      >
                        <InputNumber
                          min={0}
                          max={1440}
                          step={5}
                          addonAfter={t('common.minutesUnit')}
                          className="w-100"
                          placeholder={t('pages.assessmentBuilder.timeLimitPlaceholder')}
                        />
                      </Form.Item>
                    </Col>
                  </Row>

                  {/* Compact Schedule Summary */}
                  {(() => {
                    const windowInfo = getExamWindowSummary();
                    const startDay = watchedStartTime ? dayjs(watchedStartTime) : null;
                    const endDay = watchedEndTime ? dayjs(watchedEndTime) : null;

                    return (
                      <div className="p-2.5 rounded-2 bg-light border text-xs mt-1">
                        {windowInfo.isError ? (
                          <span className="text-danger font-semibold">{windowInfo.description}</span>
                        ) : startDay?.isValid() && endDay?.isValid() ? (
                          <div className="d-flex items-center justify-between flex-wrap gap-2 text-secondary-color">
                            <span>
                              {t('pages.assessmentBuilder.timelineOpenPrefix')}{' '}
                              <strong className="text-primary-color">{startDay.format('HH:mm DD/MM/YYYY')}</strong>
                              {' → '}
                              <strong className="text-primary-color">{endDay.format('HH:mm DD/MM/YYYY')}</strong>
                            </span>
                            <Tag color="blue" className="m-0 text-2xs font-semibold">
                              {t('pages.assessmentBuilder.minutesValue', { mins: watchedTimeLimit || 0 })}
                            </Tag>
                          </div>
                        ) : (
                          <span className="text-muted-color">{windowInfo.description}</span>
                        )}
                      </div>
                    );
                  })()}
                </Card>

                {/* Card 2: Security & Anti-Cheat */}
                <Card
                  bordered
                  title={
                    <span className="font-bold text-sm">
                      {t('pages.assessmentBuilder.securityCardTitle')}
                    </span>
                  }
                  className="velica-card mb-0"
                >
                  <div className="divide-y divide-slate-100">
                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.requireFullscreenTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.requireFullscreenDesc')}
                        </div>
                      </div>
                      <Form.Item name="requireFullscreen" valuePropName="checked" className="m-0">
                        <Switch size="small" />
                      </Form.Item>
                    </div>

                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.proctoringTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.proctoringDesc')}
                        </div>
                      </div>
                      <Form.Item name="enableProctoring" valuePropName="checked" className="m-0">
                        <Switch size="small" />
                      </Form.Item>
                    </div>

                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.shuffleQuestionsTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.shuffleQuestionsDesc')}
                        </div>
                      </div>
                      <Form.Item name="shuffleQuestions" valuePropName="checked" className="m-0">
                        <Switch size="small" />
                      </Form.Item>
                    </div>

                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.shuffleAnswersTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.shuffleAnswersDesc')}
                        </div>
                      </div>
                      <Form.Item name="shuffleAnswers" valuePropName="checked" className="m-0">
                        <Switch size="small" />
                      </Form.Item>
                    </div>
                  </div>
                </Card>
              </Col>

              {/* Right Column: Result Publishing Policy & Hybrid Exam Rules */}
              <Col xs={24} lg={12}>
                {/* Card 3: Result Release & Review Policy */}
                <Card
                  bordered
                  title={
                    <span className="font-bold text-sm">
                      {t('pages.assessmentBuilder.releaseCardTitle')}
                    </span>
                  }
                  className={`velica-card ${questionStats.essayCount > 0 ? 'mb-4' : 'mb-0'}`}
                >
                  <div className="divide-y divide-slate-100">
                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.showScoreTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.showScoreDesc')}
                        </div>
                      </div>
                      <Form.Item name="showScoreAfterSubmission" valuePropName="checked" className="m-0" initialValue={true}>
                        <Switch size="small" defaultChecked />
                      </Form.Item>
                    </div>

                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.allowReviewTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.allowReviewDesc')}
                        </div>
                      </div>
                      <Form.Item name="allowReview" valuePropName="checked" className="m-0" initialValue={true}>
                        <Switch size="small" defaultChecked />
                      </Form.Item>
                    </div>

                    <Form.Item noStyle shouldUpdate={(prev, cur) => prev.allowReview !== cur.allowReview || prev.reviewTiming !== cur.reviewTiming}>
                      {({ getFieldValue }) => {
                        if (getFieldValue('allowReview') === false) return null;
                        const currentTiming = getFieldValue('reviewTiming') || 'AFTER_DEADLINE';

                        return (
                          <div className="p-3 rounded-2 bg-light my-1">
                            <div className="font-semibold text-2xs text-muted-color mb-2 text-uppercase">
                              {t('pages.assessmentBuilder.reviewTimingHeading')}
                            </div>
                            <Form.Item name="reviewTiming" className="m-0" initialValue="AFTER_DEADLINE">
                              <Radio.Group className="w-100 d-flex flex-col gap-1.5">
                                <div
                                  onClick={() => form.setFieldsValue({ reviewTiming: 'AFTER_DEADLINE' })}
                                  className="p-2 rounded-2 cursor-pointer d-flex items-start gap-2.5"
                                  style={{
                                    backgroundColor: currentTiming === 'AFTER_DEADLINE' ? '#ffffff' : 'transparent',
                                    border: currentTiming === 'AFTER_DEADLINE' ? '1px solid #cbd5e1' : '1px solid transparent',
                                  }}
                                >
                                  <Radio value="AFTER_DEADLINE" className="mt-0.5" />
                                  <div style={{ flex: 1 }}>
                                    <div className="d-flex items-center justify-between gap-2">
                                      <span className="font-semibold text-xs text-primary-color">
                                        {t('pages.assessmentBuilder.reviewAfterDeadlineTitle')}
                                      </span>
                                      <Tag color="blue" className="m-0 text-2xs">
                                        {t('pages.assessmentBuilder.recommendedBadge')}
                                      </Tag>
                                    </div>
                                    <div className="text-2xs text-muted-color">
                                      {t('pages.assessmentBuilder.reviewAfterDeadlineDesc')}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  onClick={() => form.setFieldsValue({ reviewTiming: 'IMMEDIATE' })}
                                  className="p-2 rounded-2 cursor-pointer d-flex items-start gap-2.5"
                                  style={{
                                    backgroundColor: currentTiming === 'IMMEDIATE' ? '#ffffff' : 'transparent',
                                    border: currentTiming === 'IMMEDIATE' ? '1px solid #cbd5e1' : '1px solid transparent',
                                  }}
                                >
                                  <Radio value="IMMEDIATE" className="mt-0.5" />
                                  <div style={{ flex: 1 }}>
                                    <div className="font-semibold text-xs text-primary-color">
                                      {t('pages.assessmentBuilder.reviewImmediateTitle')}
                                    </div>
                                    <div className="text-2xs text-muted-color">
                                      {t('pages.assessmentBuilder.reviewImmediateDesc')}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  onClick={() => form.setFieldsValue({ reviewTiming: 'NEVER' })}
                                  className="p-2 rounded-2 cursor-pointer d-flex items-start gap-2.5"
                                  style={{
                                    backgroundColor: currentTiming === 'NEVER' ? '#ffffff' : 'transparent',
                                    border: currentTiming === 'NEVER' ? '1px solid #cbd5e1' : '1px solid transparent',
                                  }}
                                >
                                  <Radio value="NEVER" className="mt-0.5" />
                                  <div style={{ flex: 1 }}>
                                    <div className="font-semibold text-xs text-primary-color">
                                      {t('pages.assessmentBuilder.reviewNeverTitle')}
                                    </div>
                                    <div className="text-2xs text-muted-color">
                                      {t('pages.assessmentBuilder.reviewNeverDesc')}
                                    </div>
                                  </div>
                                </div>
                              </Radio.Group>
                            </Form.Item>
                          </div>
                        );
                      }}
                    </Form.Item>

                    <div className="py-2.5 d-flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-primary-color">
                          {t('pages.assessmentBuilder.showCorrectAnswersTitle')}
                        </div>
                        <div className="text-2xs text-muted-color">
                          {t('pages.assessmentBuilder.showCorrectAnswersDesc')}
                        </div>
                      </div>
                      <Form.Item name="showCorrectAnswers" valuePropName="checked" className="m-0" initialValue={true}>
                        <Switch size="small" defaultChecked />
                      </Form.Item>
                    </div>
                  </div>
                </Card>

                {/* Card 4: Only show Hybrid/Essay grading policy when Essay questions exist */}
                {questionStats.essayCount > 0 && (
                  <Card
                    bordered
                    title={
                      <span className="font-bold text-sm">
                        {t('pages.assessmentBuilder.hybridCardTitle')}
                      </span>
                    }
                    className="velica-card mb-0"
                  >
                    <div className="d-flex flex-col gap-3">
                      <div className="p-2.5 bg-light rounded-2 border d-flex items-center justify-around text-center">
                        <div style={{ flex: 1, paddingRight: 8, borderRight: '1px solid #e2e8f0' }}>
                          <div className="text-2xs text-muted-color">
                            {t('pages.assessmentBuilder.mcqSectionTitle')}
                          </div>
                          <div className="font-bold text-sm text-primary-color">
                            {t('pages.assessmentBuilder.scaleValueSummary', {
                              count: questionStats.mcqCount,
                              max: questionStats.mcqPoints.toFixed(1),
                            })}
                          </div>
                        </div>
                        <div style={{ flex: 1, paddingLeft: 8 }}>
                          <div className="text-2xs text-muted-color">
                            {t('pages.assessmentBuilder.essaySectionTitle')}
                          </div>
                          <div className="font-bold text-sm text-primary-color">
                            {t('pages.assessmentBuilder.scaleValueSummary', {
                              count: questionStats.essayCount,
                              max: questionStats.essayPoints.toFixed(1),
                            })}
                          </div>
                        </div>
                      </div>

                      <Form.Item noStyle shouldUpdate={(prev, cur) => prev.hybridScoreMode !== cur.hybridScoreMode}>
                        {({ getFieldValue }) => {
                          const currentMode = getFieldValue('hybridScoreMode') || 'PARTIAL_MCQ_FIRST';
                          return (
                            <Form.Item name="hybridScoreMode" className="m-0" initialValue="PARTIAL_MCQ_FIRST">
                              <Radio.Group className="w-100 d-flex flex-col gap-1.5">
                                <div
                                  onClick={() => form.setFieldsValue({ hybridScoreMode: 'PARTIAL_MCQ_FIRST' })}
                                  className="p-2 rounded-2 cursor-pointer d-flex items-start gap-2.5"
                                  style={{
                                    backgroundColor: currentMode === 'PARTIAL_MCQ_FIRST' ? '#F8FAFC' : 'transparent',
                                    border: currentMode === 'PARTIAL_MCQ_FIRST' ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
                                  }}
                                >
                                  <Radio value="PARTIAL_MCQ_FIRST" className="mt-0.5" />
                                  <div style={{ flex: 1 }}>
                                    <div className="d-flex items-center justify-between gap-2">
                                      <span className="font-semibold text-xs text-primary-color">
                                        {t('pages.assessmentBuilder.hybridPartialTitle')}
                                      </span>
                                      <Tag color="blue" className="m-0 text-2xs">
                                        {t('pages.assessmentBuilder.recommendedBadge')}
                                      </Tag>
                                    </div>
                                    <div className="text-2xs text-muted-color">
                                      {t('pages.assessmentBuilder.hybridPartialDesc')}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  onClick={() => form.setFieldsValue({ hybridScoreMode: 'WAIT_ALL_ESSAY' })}
                                  className="p-2 rounded-2 cursor-pointer d-flex items-start gap-2.5"
                                  style={{
                                    backgroundColor: currentMode === 'WAIT_ALL_ESSAY' ? '#F8FAFC' : 'transparent',
                                    border: currentMode === 'WAIT_ALL_ESSAY' ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
                                  }}
                                >
                                  <Radio value="WAIT_ALL_ESSAY" className="mt-0.5" />
                                  <div style={{ flex: 1 }}>
                                    <div className="font-semibold text-xs text-primary-color">
                                      {t('pages.assessmentBuilder.hybridWaitTitle')}
                                    </div>
                                    <div className="text-2xs text-muted-color">
                                      {t('pages.assessmentBuilder.hybridWaitDesc')}
                                    </div>
                                  </div>
                                </div>
                              </Radio.Group>
                            </Form.Item>
                          );
                        }}
                      </Form.Item>
                    </div>
                  </Card>
                )}
              </Col>
            </Row>
          </div>
        )}

        {/* Clean Unified Bottom Wizard Navigation Footer */}
        <Card bordered className="velica-card mt-4 no-print" bodyStyle={{ padding: '12px 20px' }}>
          <div className="d-flex items-center justify-between flex-wrap gap-3">
            <Button
              disabled={currentStep === 0}
              onClick={handlePrev}
              icon={<ArrowLeft size={14} />}
              className="velica-btn-action"
            >
              {currentStep === 2
                ? t('pages.assessmentBuilder.backToMatrixBtn')
                : t('pages.assessmentBuilder.backToPrevBtn')}
            </Button>

            <Space size="middle">
              <Button onClick={handleSaveDraft} className="velica-btn-action">
                {t('pages.assessmentBuilder.saveDraftBtn')}
              </Button>

              {currentStep < 2 ? (
                <Button
                  type="primary"
                  onClick={handleNext}
                  className="velica-btn-primary"
                >
                  {t('pages.assessmentBuilder.nextPrefix')} {stepsItems[currentStep + 1]?.title} <ArrowRight size={14} />
                </Button>
              ) : (
                <Button
                  type="primary"
                  size="middle"
                  icon={<Check size={16} />}
                  onClick={handlePublishNow}
                  className="velica-btn-primary"
                >
                  {t('pages.assessmentBuilder.publishExamBtn')}
                </Button>
              )}
            </Space>
          </div>
        </Card>
      </Form>

      {/* Question Detail & Solution Preview Modal */}
      <Modal
        centered
        title={
          <div className="d-flex items-center justify-between pe-4">
            <span className="font-bold">
              {previewQuestion && selectedQuestions.some((q) => q.id === previewQuestion.id)
                ? t('pages.assessmentBuilder.previewTitleInExam', {
                    index: selectedQuestions.findIndex((q) => q.id === previewQuestion.id) + 1,
                  })
                : t('pages.assessmentBuilder.previewTitleFromBank')}
            </span>

            {previewQuestion && selectedQuestions.some((q) => q.id === previewQuestion.id) && (
              <Space size="small">
                <Button
                  size="small"
                  icon={<ChevronLeft size={13} />}
                  disabled={selectedQuestions.findIndex((q) => q.id === previewQuestion.id) <= 0}
                  onClick={() => {
                    const idx = selectedQuestions.findIndex((q) => q.id === previewQuestion.id);
                    if (idx > 0) setPreviewQuestion(selectedQuestions[idx - 1]);
                  }}
                >
                  {t('pages.assessmentBuilder.prevQuestionBtn')}
                </Button>
                <Button
                  size="small"
                  icon={<ChevronRight size={13} />}
                  disabled={
                    selectedQuestions.findIndex((q) => q.id === previewQuestion.id) >=
                    selectedQuestions.length - 1
                  }
                  onClick={() => {
                    const idx = selectedQuestions.findIndex((q) => q.id === previewQuestion.id);
                    if (idx < selectedQuestions.length - 1) setPreviewQuestion(selectedQuestions[idx + 1]);
                  }}
                >
                  {t('pages.assessmentBuilder.nextQuestionBtn')}
                </Button>
              </Space>
            )}
          </div>
        }
        open={Boolean(previewQuestion)}
        onCancel={() => setPreviewQuestion(null)}
        width={720}
        footer={
          previewQuestion && (
            <div className="d-flex items-center justify-between">
              <span className="text-xs text-muted-color">
                {selectedQuestions.some((q) => q.id === previewQuestion.id)
                  ? t('pages.assessmentBuilder.previewStatusInExam')
                  : t('pages.assessmentBuilder.previewStatusNotInExam')}
              </span>
              <Space>
                <Button onClick={() => setPreviewQuestion(null)}>{t('common.close')}</Button>
                {selectedQuestions.some((q) => q.id === previewQuestion.id) ? (
                  <Button
                    danger
                    icon={<Trash2 size={14} />}
                    onClick={() => {
                      handleToggleSelectQuestion(previewQuestion);
                      setPreviewQuestion(null);
                    }}
                  >
                    {t('pages.assessmentBuilder.removeFromExamBtn')}
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    icon={<Plus size={14} />}
                    onClick={() => {
                      handleToggleSelectQuestion(previewQuestion);
                      setPreviewQuestion(null);
                    }}
                  >
                    {t('pages.assessmentBuilder.addToExamBtnFull')}
                  </Button>
                )}
              </Space>
            </div>
          )
        }
      >
        {previewQuestion && (
          <div className="py-2">
            <div className="d-flex items-center gap-1.5 mb-3 flex-wrap">
              <span className={`velica-badge-pill ${getTypeBadgeClass(previewQuestion.type)}`}>
                {getTypeLabel(previewQuestion.type)}
              </span>
              <span className={`velica-badge-pill ${getCloBadgeClass(getQuestionClo(previewQuestion))}`}>
                {getQuestionClo(previewQuestion)}
              </span>
              <span className={`velica-badge-pill ${getDifficultyBadgeClass(previewQuestion.difficulty)}`}>
                {getDifficultyLabel(previewQuestion.difficulty)}
              </span>
              <span className="velica-badge-pill bg-amber-50 text-amber-800 border-amber-200">
                {t('pages.assessmentBuilder.pointsWithUnit', {
                  points: questionScores[previewQuestion.id] || (previewQuestion.type === QUESTION_TYPE.ESSAY ? 4.0 : 1.0),
                })}
              </span>
            </div>

            {/* Question Text */}
            <div className="p-3 bg-light rounded-3 border mb-3">
              <div className="text-2xs text-muted-color font-bold text-uppercase mb-1">
                {t('pages.assessmentBuilder.previewPromptHeading')}
              </div>
              <div className="text-sm font-semibold text-primary-color lh-base">
                <MathRenderer content={previewQuestion.content} />
              </div>
            </div>

            {/* Attached Diagram / Image */}
            {previewQuestion.imageUrl && (
              <div className="mb-3">
                <div className="text-2xs text-muted-color font-bold text-uppercase mb-1">
                  {t('pages.assessmentBuilder.previewDiagramHeading')}
                </div>
                <div className="border rounded-3 p-2 bg-white text-center">
                  <img
                    src={previewQuestion.imageUrl}
                    alt={t('pages.assessmentBuilder.diagramAltPreview')}
                    style={{ maxHeight: 220, maxWidth: 460, objectFit: 'contain' }}
                    className="mx-auto rounded"
                  />
                </div>
              </div>
            )}

            {/* MCQ Options with Answer Indicator */}
            {previewQuestion.options && previewQuestion.options.length > 0 && (
              <div className="mb-3">
                <div className="text-2xs font-bold text-muted-color text-uppercase mb-1.5">
                  {t('pages.assessmentBuilder.previewOptionsHeading')}
                </div>
                <div className="d-flex flex-col gap-1.5">
                  {previewQuestion.options.map((opt, i) => {
                    const isCorrect = opt.isCorrect;
                    const isSingleChoice = previewQuestion.type === QUESTION_TYPE.MCQ;
                    return (
                      <div
                        key={opt.id}
                        className="p-2 rounded-2 border d-flex items-start gap-2 transition-all"
                        style={{
                          backgroundColor: isCorrect ? '#ecfdf5' : '#ffffff',
                          borderColor: isCorrect ? '#6ee7b7' : '#e2e8f0',
                          borderWidth: isCorrect ? '1.5px' : '1px',
                          borderStyle: 'solid',
                        }}
                      >
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            minWidth: 22,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: isSingleChoice ? '50%' : 4,
                            fontSize: 12,
                            fontWeight: 700,
                            backgroundColor: isCorrect ? '#059669' : '#f1f5f9',
                            color: isCorrect ? '#ffffff' : '#475569',
                            border: isCorrect ? '1px solid #047857' : '1px solid #cbd5e1',
                            flexShrink: 0,
                            lineHeight: 1,
                          }}
                        >
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span
                          className="text-xs flex-1"
                          style={{
                            color: isCorrect ? '#064e3b' : 'var(--velica-text-primary, #1e293b)',
                            fontWeight: isCorrect ? 600 : 400,
                            paddingTop: 1,
                          }}
                        >
                          <MathRenderer content={opt.text} />
                        </span>
                        {isCorrect && (
                          <Tag
                            color={isSingleChoice ? 'success' : 'processing'}
                            className="m-0 font-semibold text-xs"
                            style={{
                              backgroundColor: isSingleChoice ? '#d1fae5' : '#e0f2fe',
                              color: isSingleChoice ? '#065f46' : '#0369a1',
                              borderColor: isSingleChoice ? '#6ee7b7' : '#bae6fd',
                              flexShrink: 0,
                            }}
                            icon={
                              isSingleChoice ? (
                                <CheckCircle2 size={11} className="align-middle me-0.5" />
                              ) : (
                                <CheckSquare size={11} className="align-middle me-0.5" />
                              )
                            }
                          >
                            {t('pages.assessmentBuilder.correctAnswerTag')}
                          </Tag>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Essay Submission Format in Preview */}
            {previewQuestion.type === QUESTION_TYPE.ESSAY && (
              <div className="mb-3 p-3 bg-light rounded-2 border">
                <div className="text-2xs font-bold text-muted-color text-uppercase mb-1 d-flex items-center gap-1.5">
                  <FileText size={13} className="text-brand-color" />
                  {t('pages.assessmentBuilder.previewEssayDeliveryHeading')}
                </div>
                <div className="text-xs text-primary-color font-semibold">
                  {t('pages.assessmentBuilder.previewEssayDeliveryText')}
                </div>
              </div>
            )}

            {/* Explanation / Sample Answer / Rubric in Preview */}
            {(previewQuestion.explanation ||
              previewQuestion.gradingConfig?.rubricId ||
              previewQuestion.rubricId ||
              previewQuestion.type === QUESTION_TYPE.ESSAY) && (
              <div className="mt-4 p-3 bg-sky-50 border border-sky-200 rounded-2">
                {previewQuestion.type === QUESTION_TYPE.ESSAY &&
                (previewQuestion.gradingConfig?.evaluationType === EVALUATION_TYPE.RUBRIC ||
                  previewQuestion.rubricId) ? (
                  <div>
                    <div className="d-flex items-center justify-between flex-wrap gap-2 mb-1.5">
                      <div className="d-flex items-center gap-1.5">
                        <Award size={15} className="text-brand-color" />
                        <span className="text-2xs text-sky-900 font-bold">
                          {t('pages.assessmentBuilder.previewRubricHeading')}
                        </span>
                      </div>
                      <Button
                        size="small"
                        type="link"
                        icon={<Eye size={12} />}
                        className="p-0 h-auto text-2xs font-semibold text-brand-color"
                        onClick={() => {
                          const targetR =
                            previewQuestion.gradingConfig?.rubricDetail ||
                            rubricPresets.find(
                              (r) =>
                                r.id ===
                                (previewQuestion.gradingConfig?.rubricId || previewQuestion.rubricId)
                            );
                          if (targetR) {
                            setActivePreviewRubric(targetR);
                            setPreviewRubricModalOpen(true);
                          }
                        }}
                      >
                        {t('pages.assessmentBuilder.viewFullMatrixBtn')}
                      </Button>
                    </div>
                    <div className="text-xs font-semibold text-primary-color mb-1.5">
                      {previewQuestion.gradingConfig?.rubricDetail?.title ||
                        rubricPresets.find(
                          (r) =>
                            r.id ===
                            (previewQuestion.gradingConfig?.rubricId || previewQuestion.rubricId)
                        )?.title ||
                        previewQuestion.explanation}
                    </div>
                    {(previewQuestion.gradingConfig?.rubricDetail?.criteria ||
                      rubricPresets.find(
                        (r) =>
                          r.id ===
                          (previewQuestion.gradingConfig?.rubricId || previewQuestion.rubricId)
                      )?.criteria) && (
                      <div className="d-flex flex-wrap gap-1.5">
                        {(
                          previewQuestion.gradingConfig?.rubricDetail?.criteria ||
                          rubricPresets.find(
                            (r) =>
                              r.id ===
                              (previewQuestion.gradingConfig?.rubricId || previewQuestion.rubricId)
                          )?.criteria
                        )?.map((c) => (
                          <Tag key={c.id} color="blue" className="text-2xs m-0">
                            {c.name || c.title}: <strong>{c.weightPercent}%</strong>
                          </Tag>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="d-flex items-center gap-1.5 mb-1">
                      <Lightbulb size={14} className="text-amber-500" />
                      <span className="text-2xs text-sky-900 font-bold">
                        {previewQuestion.type === QUESTION_TYPE.ESSAY
                          ? t('pages.assessmentBuilder.previewEssayCriteriaHeading')
                          : t('pages.assessmentBuilder.previewSolutionHeading')}
                      </span>
                    </div>
                    <div className="text-xs text-sky-900 lh-base">
                      <MathRenderer
                        content={
                          previewQuestion.gradingConfig?.manualGuideline ||
                          previewQuestion.explanation ||
                          (previewQuestion.type === QUESTION_TYPE.ESSAY
                            ? `${t('pages.assessmentBuilder.manualGuidelineShort')} ${t('pages.assessmentBuilder.noRubricTag')}`
                            : '')
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Unified Question Add & Edit Modal */}
      <Modal
        centered
        title={
          <div className="d-flex items-center gap-2">
            {editingQuestion ? (
              <>
                <Edit3 size={18} className="text-brand-color" />
                <span className="font-bold text-base text-primary-color">
                  {t('pages.assessmentBuilder.editModalTitle', {
                    index: editQuestionIndex !== null ? editQuestionIndex + 1 : '',
                  })}
                </span>
              </>
            ) : (
              <>
                <PlusCircle size={18} className="text-brand-color" />
                <span className="font-bold text-base text-primary-color">
                  {t('pages.assessmentBuilder.addModalTitle')}
                </span>
              </>
            )}
          </div>
        }
        open={questionModalOpen}
        onCancel={() => {
          setQuestionModalOpen(false);
          setEditingQuestion(null);
          setEditQuestionIndex(null);
        }}
        width={900}
        destroyOnClose
        footer={
          questionModalTab === 'compose'
            ? [
                <Button
                  key="cancel"
                  onClick={() => {
                    setQuestionModalOpen(false);
                    setEditingQuestion(null);
                    setEditQuestionIndex(null);
                  }}
                >
                  {t('common.cancel')}
                </Button>,
                <Button
                  key="submit"
                  type="primary"
                  onClick={handleSaveQuestion}
                  className="velica-btn-primary"
                  icon={<Check size={14} />}
                >
                  {editingQuestion
                    ? t('pages.assessmentBuilder.saveQuestionChangesBtn')
                    : t('pages.assessmentBuilder.addToExamBtnFull')}
                </Button>,
              ]
            : [
                <Button
                  key="close"
                  type="primary"
                  onClick={() => setQuestionModalOpen(false)}
                  className="velica-btn-primary"
                >
                  {t('pages.assessmentBuilder.doneSelectedBtn', { count: selectedQuestions.length })}
                </Button>,
              ]
        }
      >
        <div className="py-1">
          {editingQuestion ? (
            renderQuestionForm(true)
          ) : (
            <Tabs
              activeKey={questionModalTab}
              onChange={(key) => setQuestionModalTab(key as 'compose' | 'bank')}
              items={[
                {
                  key: 'compose',
                  label: (
                    <span className="d-flex items-center gap-1.5 font-semibold">
                      <Edit3 size={15} />
                      {t('pages.assessmentBuilder.tabComposeNew')}
                    </span>
                  ),
                  children: renderQuestionForm(false),
                },
                {
                  key: 'bank',
                  label: (
                    <span className="d-flex items-center gap-1.5 font-semibold">
                      <Database size={15} />
                      {t('pages.assessmentBuilder.tabPickFromBank')}
                    </span>
                  ),
                  children: (
                    <div className="py-2">
                      {/* Filter Bar */}
                      <div className="p-2.5 bg-light rounded-2 border mb-3">
            <div className="d-flex items-center gap-2 mb-2 flex-wrap">
              <Input
                size="small"
                prefix={<Search size={13} className="text-muted-color" />}
                placeholder={t('pages.assessmentBuilder.searchQuestionPlaceholder')}
                value={bankSearch}
                onChange={(e) => {
                  setBankSearch(e.target.value);
                  setBankPage(1);
                }}
                allowClear
                className="flex-1 min-w-160"
              />
              <Radio.Group
                size="small"
                value={bankStatusFilter}
                onChange={(e) => {
                  setBankStatusFilter(e.target.value);
                  setBankPage(1);
                }}
              >
                <Radio.Button value="ALL">{t('pages.assessmentBuilder.filterAll')}</Radio.Button>
                <Radio.Button value="UNSELECTED">{t('pages.assessmentBuilder.filterUnselected')}</Radio.Button>
                <Radio.Button value="SELECTED">{t('pages.assessmentBuilder.filterSelected')}</Radio.Button>
              </Radio.Group>
            </div>

            <div className="d-flex items-center gap-2 flex-wrap">
              <Select
                size="small"
                value={bankCloFilter}
                onChange={(val) => {
                  setBankCloFilter(val);
                  setBankPage(1);
                }}
                style={{ width: 110 }}
                options={[
                  { value: 'ALL', label: t('questionBank.allClo') },
                  ...['CLO1', 'CLO2', 'CLO3', 'CLO4'].map((c) => ({ value: c, label: c })),
                ]}
              />

              <Select
                size="small"
                value={bankDifficultyFilter}
                onChange={(val) => {
                  setBankDifficultyFilter(val);
                  setBankPage(1);
                }}
                style={{ width: 118 }}
                options={[
                  { value: 'ALL', label: t('questionBank.allDifficulties') },
                  ...QUESTION_DIFFICULTY_CATALOG.map((d) => ({
                    value: d.value,
                    label: t(d.labelKey),
                  })),
                ]}
              />

              <Select
                size="small"
                value={bankTypeFilter}
                onChange={(val) => {
                  setBankTypeFilter(val);
                  setBankPage(1);
                }}
                style={{ width: 122 }}
                options={[
                  { value: 'ALL', label: t('questionBank.allTypes') },
                  ...QUESTION_TYPE_CATALOG.filter((qt) => qt.value !== QUESTION_TYPE.FILL_BLANK).map((qt) => ({
                    value: qt.value,
                    label: t(qt.labelKey),
                  })),
                ]}
              />

              {(bankSearch || bankDifficultyFilter !== 'ALL' || bankTypeFilter !== 'ALL' || bankCloFilter !== 'ALL' || bankStatusFilter !== 'ALL') && (
                <Button
                  size="small"
                  type="text"
                  icon={<RotateCcw size={11} />}
                  onClick={handleResetBankFilters}
                  className="text-xs p-1 h-auto text-muted-color"
                >
                  {t('questionBank.clearFilters')}
                </Button>
              )}
            </div>
          </div>

          {/* Questions list */}
          {filteredBankQuestions.length === 0 ? (
            <div className="text-center py-5 text-muted-color">
              {t('pages.assessmentBuilder.bankModalEmpty')}
            </div>
          ) : (
            <div className="d-flex flex-col gap-2 max-h-400 overflow-y-auto pe-1">
              {paginatedBankQuestions.map((q) => {
                const isSelected = selectedQuestions.some((item) => item.id === q.id);
                const clo = getQuestionClo(q);

                return (
                  <div
                    key={q.id}
                    className={`p-2.5 border rounded-2 transition-all d-flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-light-brand border-brand' : 'bg-white hover-bg-light border-light'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="d-flex items-center gap-1.5 mb-1 flex-wrap">
                        <Tag color={clo === 'CLO1' ? 'indigo' : clo === 'CLO2' ? 'cyan' : 'purple'} className="velica-tag-pill font-bold text-2xs m-0">
                          {clo}
                        </Tag>
                        <Tag color={q.type === QUESTION_TYPE.MCQ ? 'blue' : q.type === QUESTION_TYPE.ESSAY ? 'magenta' : 'default'} className="velica-tag-pill text-2xs m-0">
                          {getTypeLabel(q.type)}
                        </Tag>
                        <Tag
                          color={
                            q.difficulty === 'EASY'
                              ? 'green'
                              : q.difficulty === 'MEDIUM'
                              ? 'blue'
                              : q.difficulty === 'HARD'
                              ? 'orange'
                              : 'red'
                          }
                          className="velica-tag-pill text-2xs m-0"
                        >
                          {getDifficultyLabel(q.difficulty)}
                        </Tag>
                      </div>

                      <div className="text-xs font-medium text-primary-color line-clamp-2">
                        <MathRenderer content={q.content} />
                      </div>
                    </div>

                    <Space size="small">
                      <Button
                        size="small"
                        type="text"
                        icon={<Eye size={13} className="text-muted-color" />}
                        onClick={() => setPreviewQuestion(q)}
                      />
                      {isSelected ? (
                        <Button
                          size="small"
                          danger
                          onClick={() => handleToggleSelectQuestion(q)}
                        >
                          {t('pages.assessmentBuilder.removeShortBtn')}
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<Plus size={12} />}
                          onClick={() => handleToggleSelectQuestion(q)}
                        >
                          {t('pages.assessmentBuilder.selectShortBtn')}
                        </Button>
                      )}
                    </Space>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          <div className="d-flex justify-between items-center mt-3 pt-2 border-top">
            <span className="text-xs text-muted-color">
              {t('pages.assessmentBuilder.showingBankPage', {
                showing: paginatedBankQuestions.length,
                total: filteredBankQuestions.length,
              })}
            </span>
            <Pagination
              current={bankPage}
              pageSize={bankPageSize}
              total={filteredBankQuestions.length}
              onChange={(page) => setBankPage(page)}
              showSizeChanger={false}
              size="small"
            />
          </div>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </div>
      </Modal>

      {/* Modal Matrix Statistics */}
      <Modal
        centered
        title={
          <span className="font-bold">
            {t('pages.assessmentBuilder.matrixModalTitle')}
          </span>
        }
        open={matrixModalOpen}
        onCancel={() => setMatrixModalOpen(false)}
        width={760}
        footer={[
          <Button key="close" onClick={() => setMatrixModalOpen(false)}>
            {t('common.close')}
          </Button>,
        ]}
      >
        <div className="py-2">
          <Row gutter={[16, 16]}>
            <Col xs={24} md={8}>
              <Card
                size="small"
                bordered
                title={
                  <span className="font-bold text-xs">
                    {t('pages.assessmentBuilder.matrixBloomCard')}
                  </span>
                }
              >
                <div className="d-flex flex-col gap-2">
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="green">{t('categories.difficulties.EASY')}</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: difficultyMatrix.EASY })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="blue">{t('categories.difficulties.MEDIUM')}</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: difficultyMatrix.MEDIUM })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="orange">{t('categories.difficulties.HARD')}</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: difficultyMatrix.HARD })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="red">{t('categories.difficulties.VERY_HARD')}</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: difficultyMatrix.VERY_HARD })}
                    </span>
                  </div>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={8}>
              <Card
                size="small"
                bordered
                title={
                  <span className="font-bold text-xs">
                    {t('pages.assessmentBuilder.matrixCloCard')}
                  </span>
                }
              >
                <div className="d-flex flex-col gap-2">
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="indigo">CLO1</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: cloMatrix.CLO1 })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="cyan">CLO2</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: cloMatrix.CLO2 })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="purple">CLO3</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: cloMatrix.CLO3 })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="geekblue">CLO4</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', {
                        count: selectedQuestions.filter((q) => getQuestionClo(q) === 'CLO4').length,
                      })}
                    </span>
                  </div>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={8}>
              <Card
                size="small"
                bordered
                title={
                  <span className="font-bold text-xs">
                    {t('pages.assessmentBuilder.matrixFormatCard')}
                  </span>
                }
              >
                <div className="d-flex flex-col gap-2">
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="geekblue">{t('pages.assessmentBuilder.mcqGroupTag')}</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', {
                        count: typeMatrix.MCQ + typeMatrix.MULTI_CHOICE + typeMatrix.TRUE_FALSE + typeMatrix.FILL_BLANK,
                      })}
                    </span>
                  </div>
                  <div className="d-flex justify-between items-center text-xs">
                    <Tag color="magenta">{t('pages.assessmentBuilder.essayGroupTag')}</Tag>
                    <span className="font-bold">
                      {t('pages.assessmentBuilder.questionCountShort', { count: typeMatrix.ESSAY })}
                    </span>
                  </div>
                  <Divider className="my-1" />
                  <div className="d-flex justify-between items-center text-xs text-muted-color">
                    <span>{t('pages.assessmentBuilder.totalQuestionsCount')}</span>
                    <span className="font-bold text-primary-color">
                      {t('pages.assessmentBuilder.questionCountShort', { count: selectedQuestions.length })}
                    </span>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>
        </div>
      </Modal>

      {/* Rubric Matrix Full Preview Modal */}
      <Modal
        centered
        title={
          <span className="font-bold text-base text-primary-color">
            {t('pages.assessmentBuilder.rubricModalTitle', { title: activePreviewRubric?.title || '' })}
          </span>
        }
        open={previewRubricModalOpen}
        onCancel={() => {
          setPreviewRubricModalOpen(false);
          setActivePreviewRubric(null);
        }}
        width={880}
        footer={[
          <Button
            key="close"
            onClick={() => {
              setPreviewRubricModalOpen(false);
              setActivePreviewRubric(null);
            }}
          >
            {t('pages.assessmentBuilder.closePreviewBtn')}
          </Button>,
        ]}
      >
        {activePreviewRubric && (
          <div className="py-2">
            <div className="p-3 bg-light rounded-2 border mb-3 d-flex items-center justify-between flex-wrap gap-2 text-xs">
              <div>
                <strong className="text-primary-color">{t('pages.assessmentBuilder.courseSubjectPrefix')}</strong>{' '}
                <Tag color="blue">{activePreviewRubric.courseSubjectId || t('pages.assessmentBuilder.generalSubject')}</Tag>
                {activePreviewRubric.description && (
                  <div className="text-muted-color mt-1">{activePreviewRubric.description}</div>
                )}
              </div>
              <Space size="small">
                <Tag color="purple" className="m-0 font-medium">
                  {t('pages.assessmentBuilder.criteriaEvalCount', { count: activePreviewRubric.criteria.length })}
                </Tag>
                <Tag color="geekblue" className="m-0 font-medium">
                  {t('pages.assessmentBuilder.rubricTotalMaxTag', { score: activePreviewRubric.totalMaxScore })}
                </Tag>
              </Space>
            </div>

            <div className="border rounded-2 overflow-hidden">
              <Table
                dataSource={activePreviewRubric.criteria.map((c, idx) => ({ ...c, key: c.id, index: idx + 1 }))}
                pagination={false}
                bordered
                size="small"
                columns={[
                  {
                    title: t('pages.assessmentBuilder.rubricColCriteria'),
                    width: 250,
                    render: (_, record) => (
                      <div>
                        <div className="font-bold text-xs text-primary-color mb-1">
                          #{record.index}. {record.name || record.title}
                        </div>
                        <Space size={4}>
                          <Tag color="cyan" className="m-0 font-semibold text-2xs">
                            {t('pages.assessmentBuilder.weightLabelShort', { weight: record.weightPercent })}
                          </Tag>
                          <Tag color="blue" className="m-0 font-semibold text-2xs">
                            {record.maxPoints ?? ((activePreviewRubric.totalMaxScore * record.weightPercent) / 100).toFixed(1)}
                            {t('common.pointsUnit')}
                          </Tag>
                        </Space>
                      </div>
                    ),
                  },
                  {
                    title: t('pages.assessmentBuilder.rubricColLevels'),
                    render: (_, record) => (
                      <div className="d-flex flex-col gap-1.5 py-1">
                        {(record.levels || []).map((lvl, lIdx) => (
                          <div
                            key={lvl.id || lIdx}
                            className="p-1.5 rounded bg-light border d-flex items-start gap-2 text-2xs"
                          >
                            <Tag color="geekblue" className="m-0 flex-shrink-0 font-semibold text-2xs">
                              {lvl.label}: {lvl.score}
                              {t('common.pointsUnit')}
                            </Tag>
                            <span className="text-secondary-color flex-1">{lvl.description}</span>
                          </div>
                        ))}
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Random Exam Generator */}
      <RandomExamGeneratorModal
        open={randomGeneratorOpen}
        onClose={() => setRandomGeneratorOpen(false)}
        bankQuestions={bankQuestions.filter((q) => !q.isHidden)}
        targetMaxScore={targetMaxScore}
        onApply={(result) => {
          setSelectedQuestions(result.questions);
          setQuestionScores(result.scores);
          message.success(
            t('pages.assessmentBuilder.randomAppliedSuccess', { count: result.questions.length })
          );
        }}
      />

      {/* UC51: Import Question List into Draft from CSV */}
      <ImportDraftCsvModal
        open={importDraftCsvOpen}
        onClose={() => setImportDraftCsvOpen(false)}
        bankQuestions={bankQuestions}
        existingQuestionIds={selectedQuestions.map((q) => q.id)}
        onConfirmAppend={(items) => {
          setSelectedQuestions((prev) => [...prev, ...items.map((i) => i.question)]);
          setQuestionScores((prev) => {
            const next = { ...prev };
            items.forEach((i) => {
              next[i.question.id] = i.points;
            });
            return next;
          });
          message.success(t('common.success'));
        }}
      />
    </div>
  );
};
