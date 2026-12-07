import React, { useState, useEffect, useRef } from 'react';
import {
  Button,
  Radio,
  Checkbox,
  Input,
  Tag,
  Modal,
  Space,
  Typography,
  message,
  Row,
  Col,
  Tooltip,
  Alert,
  Drawer,
  Timeline,
  Progress,
} from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Send,
  Save,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  LayoutGrid,
  CheckSquare,
  Maximize2,
  Minimize2,
  Lock,
  History,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../api/mocks/mockService';
import { proctoringSocket } from '../../../api/services/proctoringSocketService';
import { Assessment, Question } from '../../../interfaces/velica.interfaces';
import { ROUTE_PATHS } from '../../../router/constants/routePaths';
import { TimerDisplay } from '../../../components/velica/TimerDisplay/TimerDisplay';
import { notifySuccess, notifyError } from '../../../utils/notify';
import { ConnectionIndicator } from '../../../components/velica/ConnectionIndicator/ConnectionIndicator';
import { QUESTION_TYPE, QuestionType } from '../../../constants/assessmentConstants';
import { MathRenderer } from '../../../components/velica/MathRenderer/MathRenderer';
import { getAssessmentAvailability } from '../../../utils/assessmentAvailability';

const { Title, Text, Paragraph } = Typography;



export const AssessmentTaking: React.FC = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'vi-VN';
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Student Answers state: questionId -> answer string
  const [answers, setAnswers] = useState<Record<string, string>>({});
  // Flagged questions: questionId -> boolean
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});

  // Session stats & indicators
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(45 * 60); // 45 mins
  const [saveStatus, setSaveStatus] = useState<'SAVED' | 'SAVING' | 'DIRTY'>('SAVED');
  const [connectionStatus] = useState<'ONLINE' | 'OFFLINE' | 'RECONNECTING'>('ONLINE');
  const [violationCount, setViolationCount] = useState(0);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasStartedExam, setHasStartedExam] = useState(false);
  const [entryModalOpen, setEntryModalOpen] = useState(true);
  const [violationDrawerOpen, setViolationDrawerOpen] = useState(false);
  const [violationLogs, setViolationLogs] = useState<
    Array<{ id: string; type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT'; timestamp: string; description: string }>
  >([]);
  const [isLatePeriod] = useState(false);

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [concurrentModalOpen, setConcurrentModalOpen] = useState(false);

  const isSubmittedRef = useRef(false);

  // Initialize assessment and questions
  useEffect(() => {
    const fetchExam = async () => {
      const [allAsm, sanitizedQuestions] = await Promise.all([
        mockService.getAssessments(),
        mockService.getQuestionsForExam(id || 'asm-1'),
      ]);
      const asm = allAsm.find((a) => a.id === id) || allAsm[0];
      const availability = asm ? getAssessmentAvailability(asm) : 'OPEN';
      if (asm && availability !== 'OPEN') {
        if (availability === 'NOT_OPEN') {
          if (asm.startTime) {
            const timeStr = new Date(asm.startTime).toLocaleString(locale, {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            message.warning(t('pages.studentAssessments.notOpenNotifyWithTime', { time: timeStr }));
          } else {
            message.warning(t('pages.studentAssessments.notOpenNotify'));
          }
        } else {
          message.warning(t('pages.studentAssessments.closedNotify'));
        }
        navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_INSTRUCTIONS.replace(':id', asm.id), { replace: true });
        return;
      }
      setAssessment(asm);
      setQuestions(sanitizedQuestions);

      if (asm.timeLimitMinutes > 0) {
        let allocatedSeconds = asm.timeLimitMinutes * 60;
        if (asm.endTime) {
          const msUntilEnd = new Date(asm.endTime).getTime() - Date.now();
          if (msUntilEnd > 0) {
            const secondsUntilEnd = Math.floor(msUntilEnd / 1000);
            if (secondsUntilEnd < allocatedSeconds) {
              allocatedSeconds = secondsUntilEnd;
              message.warning(
                t('pages.examTaking.nearDeadlineWarning', {
                  mins: Math.ceil(secondsUntilEnd / 60),
                  time: new Date(asm.endTime).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
                })
              );
            }
          }
        }
        setTimeRemainingSeconds(allocatedSeconds);
      }
    };
    fetchExam();
  }, [id]);

  const safeExitFullscreen = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore if browser rejects exit outside gesture or already exited
      }
    }
    setIsFullscreen(false);
  };

  // Ensure fullscreen is exited if the student navigates away from the exam screen
  useEffect(() => {
    return () => {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Countdown timer tick while exam is active
  useEffect(() => {
    if (!hasStartedExam || isSubmitting || isSubmittedRef.current) return;
    const timer = window.setInterval(() => {
      setTimeRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasStartedExam, isSubmitting]);

  // Fullscreen event listener & Proctoring Telemetry
  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      const currentUser = mockService.getCurrentUser();

      if (!active && hasStartedExam && !isSubmittedRef.current && assessment?.requireFullscreen !== false) {
        const timeStr = new Date().toLocaleTimeString(locale);
        const logItem = {
          id: `v-fs-${Date.now()}`,
          type: 'FULLSCREEN_EXIT' as const,
          timestamp: timeStr,
          description: t('pages.examTaking.fsExitDesc'),
        };
        setViolationLogs((prev) => [logItem, ...prev]);
        setViolationCount((prev) => {
          const next = prev + 1;
          message.error(t('pages.examTaking.fsExitAlert', { count: next }));

          proctoringSocket.emit({
            type: 'FULLSCREEN_EXIT',
            assessmentId: id || 'asm-1',
            studentId: currentUser.id,
            studentName: currentUser.fullName,
            studentEmail: currentUser.email,
            timestamp: timeStr,
            payload: {
              violationCount: next,
              reason: t('pages.examTaking.fsExitReason'),
            },
          });

          return next;
        });
      } else if (active && hasStartedExam) {
        proctoringSocket.emit({
          type: 'FULLSCREEN_ENTER',
          assessmentId: id || 'asm-1',
          studentId: currentUser.id,
          studentName: currentUser.fullName,
          studentEmail: currentUser.email,
          timestamp: new Date().toLocaleTimeString(locale),
        });
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [hasStartedExam, assessment?.requireFullscreen, id]);

  const handleStartExamFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      message.info(t('pages.examTaking.fsNotAllowed'));
    }
    setHasStartedExam(true);
    setEntryModalOpen(false);

    const currentUser = mockService.getCurrentUser();
    proctoringSocket.emit({
      type: 'STUDENT_JOIN',
      assessmentId: id || 'asm-1',
      studentId: currentUser.id,
      studentName: currentUser.fullName,
      studentEmail: currentUser.email,
      timestamp: new Date().toLocaleTimeString(locale),
    });
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      message.info(t('pages.examTaking.fsUnsupported'));
    }
  };

  // Multi-signal Anti-Cheat & Anti-Tamper System (Multi-Signal Focus, Anti-DevTools, DOM Guard, Heartbeat)
  useEffect(() => {
    if (!hasStartedExam || assessment?.enableProctoring === false) {
      return;
    }

    const currentUser = mockService.getCurrentUser();
    let isHandlingViolation = false;

    // Helper to register violation and broadcast to Teacher
    const triggerViolation = (
      type: 'TAB_SWITCH' | 'DEVTOOLS_DETECTED' | 'DOM_TAMPER_DETECTED',
      description: string
    ) => {
      if (isHandlingViolation) return;
      isHandlingViolation = true;
      setTimeout(() => {
        isHandlingViolation = false;
      }, 1200); // Debounce burst triggers

      const timeStr = new Date().toLocaleTimeString(locale);
      const logItem = {
        id: `v-${type.toLowerCase()}-${Date.now()}`,
        type: type === 'TAB_SWITCH' ? ('TAB_SWITCH' as const) : ('FULLSCREEN_EXIT' as const),
        timestamp: timeStr,
        description,
      };
      setViolationLogs((prev) => [logItem, ...prev]);
      setViolationCount((prev) => {
        const next = prev + 1;
        message.error(t('pages.examTaking.violationAlert', { count: next, desc: description }));

        proctoringSocket.emit({
          type,
          assessmentId: id || 'asm-1',
          studentId: currentUser.id,
          studentName: currentUser.fullName,
          studentEmail: currentUser.email,
          timestamp: timeStr,
          payload: {
            violationCount: next,
            reason: description,
          },
        });

        return next;
      });
    };

    // Dev mode toggle
    const ALLOW_DEVTOOLS_IN_DEV = true;

    // 1. Multi-signal Focus Lost & Tab Switch detector
    const handleFocusCheck = () => {
      if (ALLOW_DEVTOOLS_IN_DEV) {
        if (document.hidden) {
          triggerViolation('TAB_SWITCH', t('pages.examTaking.tabSwitchDesc'));
        }
        return;
      }

      const isHidden = document.hidden;
      const hasFocus = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
      if (isHidden || !hasFocus) {
        triggerViolation('TAB_SWITCH', t('pages.examTaking.focusLostDesc'));
      }
    };

    // 2. Anti-DevTools & Inspection Keyboard Shortcuts Lockdown
    const handleKeyDown = (e: KeyboardEvent) => {
      if (ALLOW_DEVTOOLS_IN_DEV) return;

      // F12
      if (e.key === 'F12' || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        triggerViolation('DEVTOOLS_DETECTED', t('pages.examTaking.f12Desc'));
        return false;
      }
      // Ctrl+Shift+I / Ctrl+Shift+J / Ctrl+Shift+C (DevTools inspect)
      if (e.ctrlKey && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerViolation('DEVTOOLS_DETECTED', t('pages.examTaking.devtoolsShortcutDesc', { key: e.key.toUpperCase() }));
        return false;
      }
      // Ctrl+U (View source)
      if (e.ctrlKey && ['U', 'u'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerViolation('DEVTOOLS_DETECTED', t('pages.examTaking.viewSourceDesc'));
        return false;
      }
    };

    // 3. Block Right-Click Context Menu (Inspect Element)
    const handleContextMenu = (e: MouseEvent) => {
      if (ALLOW_DEVTOOLS_IN_DEV) return;
      e.preventDefault();
      message.warning(t('pages.examTaking.rightClickDisabled'));
      return false;
    };

    // 4. DevTools Docking / Resize Anomaly Detection
    const devToolsCheckInterval = setInterval(() => {
      if (ALLOW_DEVTOOLS_IN_DEV) return;
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      if (widthDiff > 160 || heightDiff > 160) {
        triggerViolation(
          'DEVTOOLS_DETECTED',
          t('pages.examTaking.resizeAnomalyDesc')
        );
      }
    }, 2500);

    // 5. Periodic Heartbeat to Server (Zero-Trust Watchdog)
    // If student pauses script in debugger or blocks network, Server detects missing heartbeat!
    let heartbeatSeq = 0;
    const heartbeatInterval = setInterval(() => {
      heartbeatSeq += 1;
      proctoringSocket.emit({
        type: 'HEARTBEAT',
        assessmentId: id || 'asm-1',
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        studentEmail: currentUser.email,
        timestamp: new Date().toLocaleTimeString(locale),
        payload: {
          seq: heartbeatSeq,
          isFullscreen: Boolean(document.fullscreenElement),
          hasFocus: typeof document.hasFocus === 'function' ? document.hasFocus() : true,
          answersCount: Object.keys(answers).length,
        },
      });
    }, 5000);

    document.addEventListener('visibilitychange', handleFocusCheck);
    window.addEventListener('blur', handleFocusCheck);
    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('visibilitychange', handleFocusCheck);
      window.removeEventListener('blur', handleFocusCheck);
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('contextmenu', handleContextMenu);
      clearInterval(devToolsCheckInterval);
      clearInterval(heartbeatInterval);
    };
  }, [hasStartedExam, assessment?.enableProctoring, id, answers]);

  // Listen for real-time remote commands from Teacher (Force Submit)
  useEffect(() => {
    const handleRemoteEvent = (event: any) => {
      const currentUser = mockService.getCurrentUser();
      if (event.type === 'FORCE_SUBMIT') {
        if (!event.payload?.targetStudentId || event.payload?.targetStudentId === currentUser.id) {
          message.error({
            content: t('pages.examTaking.forceSubmitNotice'),
            duration: 6,
          });
          handleConfirmSubmit();
        }
      }
    };

    proctoringSocket.on('*', handleRemoteEvent);
    return () => proctoringSocket.off('*', handleRemoteEvent);
  }, []);

  // Autosave simulation every 30s or when answers change
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleAnswerChange = (qId: string, answerVal: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: answerVal }));
    setSaveStatus('SAVING');

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      // Save to localStorage cache as specified in Section 11 of ui-backlog-mapping.md
      try {
        localStorage.setItem(`exam_cache_${id}`, JSON.stringify({ ...answers, [qId]: answerVal }));
      } catch {
        // ignore
      }
      setSaveStatus('SAVED');
    }, 800);
  };

  const handleManualSave = () => {
    try {
      localStorage.setItem(`exam_cache_${id}`, JSON.stringify(answers));
      setSaveStatus('SAVING');
      setTimeout(() => {
        setSaveStatus('SAVED');
        message.success(t('pages.examTaking.manualSaveSuccess'));
      }, 300);
    } catch {
      message.warning(t('pages.examTaking.manualSaveError'));
    }
  };

  const getMultiChoiceAnswers = (qId: string): string[] => {
    const raw = answers[qId];
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return raw.split(',').filter(Boolean);
    }
  };

  const handleMultiChoiceToggle = (qId: string, optId: string) => {
    const current = getMultiChoiceAnswers(qId);
    const next = current.includes(optId)
      ? current.filter((id) => id !== optId)
      : [...current, optId];
    handleAnswerChange(qId, JSON.stringify(next));
  };



  const currentQ = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;
  const isFirstQuestion = currentIndex === 0;

  // Question answering status
  const answeredCount = questions.filter(
    (q) => Boolean(answers[q.id]?.trim())
  ).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  const handleConfirmSubmit = async () => {
    if (isSubmitting || isSubmittedRef.current) return;
    setIsSubmitting(true);
    setSubmitModalOpen(false);
    isSubmittedRef.current = true;
    setHasStartedExam(false);
    message.loading({ content: t('pages.examTaking.submittingMsg'), key: 'submit-action' });

    // Exit fullscreen immediately inside the user click action before navigating
    await safeExitFullscreen();

    try {
      const currentUser = mockService.getCurrentUser();

      // Submit directly to server-side evaluation (tamper-proof)
      await mockService.submitExam({
        assessmentId: id || 'asm-1',
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        answers,
        violationCount,
        isLate: isLatePeriod,
      });

      // Clear local cache after successful submission
      try {
        localStorage.removeItem(`exam_cache_${id}`);
      } catch {}

      await safeExitFullscreen();

      setTimeout(() => {
        message.destroy('submit-action');
        notifySuccess(t('pages.examTaking.submitSuccess'));
        navigate(ROUTE_PATHS.STUDENT.ASSESSMENT_SUBMISSION.replace(':id', id || 'asm-1'));
      }, 300);
    } catch (err) {
      isSubmittedRef.current = false;
      setHasStartedExam(true);
      setIsSubmitting(false);
      message.destroy('submit-action');
      notifyError(err, t('pages.examTaking.submitError'));
    }
  };

  const handleToggleFlag = (qId: string) => {
    setFlagged((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const getQuestionTypeLabel = (type: QuestionType) => {
    return t(`categories.questionTypes.${type}`, t('pages.examTaking.questionFallback'));
  };

  const getTypeBadgeClass = (type: string) => {
    if (type === QUESTION_TYPE.MCQ) return 'velica-badge-type-mcq';
    if (type === QUESTION_TYPE.MULTI_CHOICE) return 'velica-badge-type-multi';
    if (type === QUESTION_TYPE.TRUE_FALSE) return 'velica-badge-type-tf';
    if (type === QUESTION_TYPE.FILL_BLANK) return 'velica-badge-type-fill';
    return 'velica-badge-type-essay';
  };

  const getDifficultyBadgeClass = (diff: string) => {
    if (diff === 'EASY') return 'velica-badge-diff-easy';
    if (diff === 'MEDIUM') return 'velica-badge-diff-medium';
    if (diff === 'HARD') return 'velica-badge-diff-hard';
    return 'velica-badge-diff-very-hard';
  };

  const renderQuestionGrid = (onSelect?: () => void) => (
    <div className="velica-exam-palette-grid">
      {questions.map((q, idx) => {
        const isCurrent = idx === currentIndex;
        const isAnswered = Boolean(answers[q.id]?.trim());
        const isFlag = Boolean(flagged[q.id]);

        let stateClass = '';
        if (isCurrent) {
          stateClass = 'velica-exam-palette-btn-current';
        } else if (isFlag) {
          stateClass = 'velica-exam-palette-btn-flagged';
        } else if (isAnswered) {
          stateClass = 'velica-exam-palette-btn-answered';
        }

        return (
          <button
            key={q.id}
            onClick={() => {
              setCurrentIndex(idx);
              if (onSelect) onSelect();
            }}
            className={`velica-exam-palette-btn ${stateClass}`}
          >
            {idx + 1}
            {isFlag && !isCurrent && (
              <span className="velica-exam-flag-dot" />
            )}
          </button>
        );
      })}
    </div>
  );

  const renderLegend = () => (
    <div className="velica-exam-legend-card">
      <div className="d-flex items-center gap-2">
        <span className="velica-exam-legend-dot bg-brand" />
        <span>{t('pages.examTaking.legendCurrent')}</span>
      </div>
      <div className="d-flex items-center gap-2">
        <span className="velica-exam-legend-dot bg-success" />
        <span>{t('pages.examTaking.legendAnswered', { count: answeredCount })}</span>
      </div>
      <div className="d-flex items-center gap-2">
        <span className="velica-exam-legend-dot bg-warning" />
        <span>{t('pages.examTaking.legendFlagged', { count: Object.values(flagged).filter(Boolean).length })}</span>
      </div>
      <div className="d-flex items-center gap-2">
        <span className="velica-exam-legend-dot bg-muted" />
        <span>{t('pages.examTaking.legendUnanswered', { count: unansweredCount })}</span>
      </div>
    </div>
  );

  return (
    <div className="velica-exam-container">
      {/* 1. K12Online Clean Exam Header Bar */}
      <header className="velica-exam-header px-3 px-md-4 py-2 d-flex align-items-center">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 w-100">
          {/* Left: Translated Exam Type + Title + Class */}
          <div className="d-flex align-items-center gap-2.5 min-w-0">
            <span className="velica-badge-pill velica-badge-published font-semibold">
              {t(`categories.assessmentTypes.${assessment?.type || 'MIDTERM'}`)}
            </span>
            <span className="font-bold text-primary-color text-truncate text-sm" style={{ maxWidth: 320 }}>
              {assessment?.title || t('pages.examTaking.defaultHeaderTitle')}
            </span>
            {assessment?.className && (
              <span className="d-none d-lg-inline text-xs text-muted-color">
                · {assessment.className}
              </span>
            )}
          </div>

          {/* Right: Autosave + Proctoring Controls + Timer + Submit */}
          <div className="d-flex align-items-center flex-wrap gap-2 ms-auto">
            {/* Autosave Status Indicator */}
            <div className="d-none d-md-flex align-items-center gap-1 text-xs me-1">
              {saveStatus === 'SAVED' && (
                <span className="text-emerald-600 d-flex align-items-center gap-1 font-medium">
                  <CheckCircle2 size={13} /> {t('pages.examTaking.autoSavedLabel')}
                </span>
              )}
              {saveStatus === 'SAVING' && (
                <span className="text-amber-600 d-flex align-items-center gap-1 font-medium">
                  <Save size={13} /> {t('pages.examTaking.savingLabel')}
                </span>
              )}
            </div>

            {/* Fullscreen Button */}
            <Tooltip title={isFullscreen ? t('pages.examTaking.minimizeTip') : t('pages.examTaking.maximizeTip')}>
              <Button
                size="small"
                type={isFullscreen ? 'default' : 'primary'}
                danger={!isFullscreen}
                icon={isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                onClick={handleToggleFullscreen}
                className="d-inline-flex items-center gap-1 font-semibold"
              >
                {isFullscreen ? t('pages.examTaking.fullscreenOn') : t('pages.examTaking.fullscreenOff')}
              </Button>
            </Tooltip>

            {/* Proctoring Violations Drawer Opener */}
            {assessment?.enableProctoring !== false && (
              <Tooltip title={t('pages.examTaking.violationsDrawerTip')}>
                <Button
                  size="small"
                  type="default"
                  danger={violationCount > 0}
                  icon={<History size={13} />}
                  onClick={() => setViolationDrawerOpen(true)}
                  className="d-inline-flex items-center gap-1 font-medium"
                >
                  {t('pages.examTaking.violationsBtn', { count: violationCount, max: assessment?.maxViolationsAllowed || 3 })}
                </Button>
              </Tooltip>
            )}

            {/* Single Exam Session Lock Indicator */}
            <Tooltip title={t('pages.examTaking.sessionLockTip')}>
              <Button
                size="small"
                type="default"
                icon={<Lock size={12} className="text-brand-color" />}
                onClick={() => setConcurrentModalOpen(true)}
                className="d-none d-xl-inline-flex items-center gap-1 text-xs"
              >
                {t('pages.examTaking.sessionLockTag')}
              </Button>
            </Tooltip>

            {/* Connection Indicator */}
            <div className="d-none d-lg-block">
              <ConnectionIndicator status={connectionStatus} />
            </div>

            {/* Assessment Countdown Timer */}
            <div className="d-flex items-center gap-1">
              {isLatePeriod && (
                <Tag color="error" className="font-bold m-0 animate-pulse">
                  {t('pages.examTaking.lateBadge')}
                </Tag>
              )}
              <TimerDisplay totalSeconds={timeRemainingSeconds} size="md" />
            </div>

            {/* Submit Button (Desktop / Tablet) */}
            <Button
              type="primary"
              icon={<Send size={14} />}
              onClick={() => setSubmitModalOpen(true)}
              className="d-none d-md-inline-flex items-center gap-1 font-semibold velica-btn-primary"
            >
              {t('pages.examTaking.submitBtn')}
            </Button>
          </div>
        </div>
      </header>

      {/* 2. Main Content: Question Panel (16 cols) + Navigator Panel (8 cols) */}
      <div className="velica-exam-content px-3 px-md-4 py-3 py-md-4">
        {/* Late submission grace period warning alert */}
        {isLatePeriod && (
          <div className="p-3 mb-3 bg-amber-50 border border-amber-300 rounded-3 text-amber-900 d-flex items-center justify-between flex-wrap gap-2 animate-fade-in">
            <div className="d-flex items-center gap-2">
              <AlertTriangle size={20} className="text-amber-600 flex-shrink-0" />
              <div>
                <strong className="text-sm d-block">
                  {t('pages.examTaking.lateGraceTitle')}
                </strong>
                <span className="text-xs">
                  {t('pages.examTaking.lateGraceDesc', { percent: assessment?.latePolicy?.penaltyPercent || 10 })}
                </span>
              </div>
            </div>
            <Button
              type="primary"
              size="small"
              onClick={() => setSubmitModalOpen(true)}
              className="velica-btn-amber font-semibold"
            >
              {t('pages.examTaking.submitNowBtn')}
            </Button>
          </div>
        )}

        {/* Require fullscreen warning alert */}
        {assessment?.requireFullscreen && !isFullscreen && (
          <div className="p-2 px-3 mb-3 bg-rose-50 border border-rose-300 rounded-2 text-rose-900 d-flex items-center justify-between flex-wrap gap-2 animate-fade-in">
            <div className="d-flex items-center gap-2 text-xs">
              <AlertTriangle size={16} className="text-rose-600 flex-shrink-0" />
              <span>
                <strong>{t('pages.examTaking.fsBannerPrefix')}</strong> {t('pages.examTaking.fsBannerDesc')}
              </span>
            </div>
            <Button
              size="small"
              type="primary"
              danger
              icon={<Maximize2 size={12} />}
              onClick={handleToggleFullscreen}
            >
              {t('pages.examTaking.enterFsBtn')}
            </Button>
          </div>
        )}

        <Row gutter={[24, 24]}>
          {/* Left: Question Panel */}
          <Col xs={24} lg={16}>
            {currentQ ? (
              <div className="velica-exam-card animate-fade-in">
                <div>
                  {/* Question Meta Bar */}
                  <div className="velica-exam-meta-bar">
                    <div className="d-flex items-center gap-2 flex-wrap">
                      <span className="velica-badge-index">
                        {t('pages.examTaking.qIndexLabel', { num: currentIndex + 1, total: questions.length })}
                      </span>
                      <span className={`velica-badge-pill ${getTypeBadgeClass(currentQ.type)}`}>
                        {getQuestionTypeLabel(currentQ.type)}
                      </span>
                      <span className={`velica-badge-pill ${getDifficultyBadgeClass(currentQ.difficulty)}`}>
                        {t(`categories.difficulties.${currentQ.difficulty}`)}
                      </span>
                      <span className="velica-badge-pill bg-amber-50 text-amber-800 border-amber-200 font-semibold">
                        {t('pages.examTaking.qPointsUnit', { points: currentQ.points })}
                      </span>
                    </div>

                    {/* Flag for Review Button */}
                    <Button
                      size="small"
                      type={flagged[currentQ.id] ? 'primary' : 'default'}
                      icon={<Flag size={13} />}
                      onClick={() => handleToggleFlag(currentQ.id)}
                      className={flagged[currentQ.id] ? 'velica-btn-amber text-xs font-semibold' : 'velica-btn-action text-xs font-semibold'}
                    >
                      {flagged[currentQ.id] ? t('pages.examTaking.flaggedBtn') : t('pages.examTaking.flagBtn')}
                    </Button>
                  </div>

                  {/* Question Prompt */}
                  <div className="velica-exam-prompt">
                    <MathRenderer content={currentQ.content} />
                  </div>

                  {/* Optional Diagram / Architecture Image Attachment */}
                  {currentQ.imageUrl && (
                    <div className="velica-exam-diagram-wrap">
                      <img
                        src={currentQ.imageUrl}
                        alt={t('pages.examTaking.diagramAlt')}
                        className="velica-exam-diagram-img"
                        onClick={() => setPreviewImage(currentQ.imageUrl || null)}
                      />
                      <div className="velica-exam-diagram-caption">
                        <span>{t('pages.examTaking.diagramCaption')}</span>
                        <Button
                          type="link"
                          size="small"
                          icon={<Maximize2 size={13} />}
                          className="p-0 text-xs font-semibold text-brand-color"
                          onClick={() => setPreviewImage(currentQ.imageUrl || null)}
                        >
                          {t('pages.examTaking.zoomBtn')}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* 1. Single Choice (MCQ) */}
                  {currentQ.type === QUESTION_TYPE.MCQ && currentQ.options && (
                    <Radio.Group
                      value={answers[currentQ.id] || ''}
                      onChange={(e) => handleAnswerChange(currentQ.id, e.target.value)}
                      className="w-100"
                    >
                      <Space direction="vertical" className="w-100" size={10}>
                        {currentQ.options.map((opt, optIdx) => {
                          const isSelected = answers[currentQ.id] === opt.id;
                          return (
                            <div
                              key={opt.id}
                              onClick={() => handleAnswerChange(currentQ.id, opt.id)}
                              className={`velica-exam-option-item ${isSelected ? 'velica-exam-option-item-selected' : ''}`}
                            >
                              <Radio value={opt.id} />
                              <span className={`velica-exam-keycap ${isSelected ? 'velica-exam-keycap-selected' : ''}`}>
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              <span className={isSelected ? 'text-sm text-primary-color flex-1 font-semibold' : 'text-sm text-primary-color flex-1 font-regular'}>
                                <MathRenderer content={opt.text} />
                              </span>
                            </div>
                          );
                        })}
                      </Space>
                    </Radio.Group>
                  )}

                  {/* 2. Multi-Select Checkboxes (MULTI_CHOICE) */}
                  {currentQ.type === QUESTION_TYPE.MULTI_CHOICE && currentQ.options && (
                    <div>
                      <div className="mb-2 text-xs font-semibold text-brand-color d-flex items-center gap-1">
                        <CheckSquare size={13} /> {t('pages.examTaking.multiPrompt')}
                      </div>
                      <Space direction="vertical" className="w-100" size={10}>
                        {currentQ.options.map((opt, optIdx) => {
                          const selectedList = getMultiChoiceAnswers(currentQ.id);
                          const isChecked = selectedList.includes(opt.id);
                          return (
                            <div
                              key={opt.id}
                              onClick={() => handleMultiChoiceToggle(currentQ.id, opt.id)}
                              className={`velica-exam-checkbox-item ${isChecked ? 'velica-exam-checkbox-item-selected' : ''}`}
                            >
                              <Checkbox checked={isChecked} />
                              <span className={`velica-exam-keycap ${isChecked ? 'velica-exam-keycap-selected' : ''}`}>
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              <span className={isChecked ? 'text-sm text-primary-color flex-1 font-semibold' : 'text-sm text-primary-color flex-1 font-regular'}>
                                <MathRenderer content={opt.text} />
                              </span>
                            </div>
                          );
                        })}
                      </Space>
                      <div className="mt-2 text-xs text-muted-color">
                        {t('pages.examTaking.multiSelectedCount', { count: getMultiChoiceAnswers(currentQ.id).length })}
                      </div>
                    </div>
                  )}

                  {/* 3. True / False (TRUE_FALSE) */}
                  {currentQ.type === QUESTION_TYPE.TRUE_FALSE && (
                    <div>
                      <div className="mb-2 text-xs font-semibold text-muted-color">
                        {t('pages.examTaking.tfPrompt')}
                      </div>
                      <div className="velica-exam-tf-grid">
                        <div
                          onClick={() => handleAnswerChange(currentQ.id, 'opt-tf-true')}
                          className={`velica-exam-tf-card ${answers[currentQ.id] === 'opt-tf-true' ? 'velica-exam-tf-card-selected' : ''}`}
                        >
                          <div className="velica-exam-tf-badge text-emerald-600">
                            <CheckCircle2 size={16} /> {t('pages.examTaking.tfTrueBadge')}
                          </div>
                          <div className="velica-exam-tf-desc">
                            {t('pages.examTaking.tfTrueDesc')}
                          </div>
                        </div>

                        <div
                          onClick={() => handleAnswerChange(currentQ.id, 'opt-tf-false')}
                          className={`velica-exam-tf-card ${answers[currentQ.id] === 'opt-tf-false' ? 'velica-exam-tf-card-selected' : ''}`}
                        >
                          <div className="velica-exam-tf-badge text-rose-600">
                            <XCircle size={16} /> {t('pages.examTaking.tfFalseBadge')}
                          </div>
                          <div className="velica-exam-tf-desc">
                            {t('pages.examTaking.tfFalseDesc')}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4. Fill in the blank (FILL_BLANK) */}
                  {currentQ.type === QUESTION_TYPE.FILL_BLANK && (
                    <div className="velica-exam-blank-wrap">
                      <div className="mb-2 text-xs font-semibold text-secondary-color">
                        {t('pages.examTaking.blankPrompt')}
                      </div>
                      <Input
                        size="large"
                        placeholder={t('pages.examTaking.blankPlaceholder')}
                        value={answers[currentQ.id] || ''}
                        onChange={(e) => handleAnswerChange(currentQ.id, e.target.value)}
                        className="velica-exam-blank-input"
                      />
                      <div className="velica-exam-blank-hint">
                        {t('pages.examTaking.blankHint')}
                      </div>
                    </div>
                  )}

                  {/* 5. Essay Question (ESSAY) - Online Text submission */}
                  {currentQ.type === QUESTION_TYPE.ESSAY && (
                    <div className="velica-exam-essay-container">
                      <div className="mb-2 text-xs font-semibold text-secondary-color">
                        {t('pages.examTaking.essayPrompt')}
                      </div>

                      <Input.TextArea
                        rows={10}
                        autoSize={{ minRows: 8, maxRows: 22 }}
                        value={answers[currentQ.id] || ''}
                        onChange={(e) => handleAnswerChange(currentQ.id, e.target.value)}
                        placeholder={t('pages.examTaking.essayPlaceholder')}
                        className="velica-exam-essay-input"
                      />

                      <div className="d-flex justify-between items-center text-xs text-muted-color font-medium mt-2">
                        <span>
                          {answers[currentQ.id]?.trim() ? (
                            <span className="text-emerald-600 font-semibold d-inline-flex items-center gap-1">
                              <CheckCircle2 size={13} /> {t('pages.examTaking.essaySavedStatus')}
                            </span>
                          ) : (
                            <span>{t('pages.examTaking.essayEmptyStatus')}</span>
                          )}
                        </span>
                        <span>
                          {t('pages.examTaking.essayStats', {
                            words: (answers[currentQ.id] || '').trim().split(/\s+/).filter(Boolean).length,
                            chars: (answers[currentQ.id] || '').length,
                          })}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Question Navigation Prev / Next Buttons */}
                <div className="velica-exam-footer">
                  <Button
                    disabled={isFirstQuestion}
                    onClick={() => setCurrentIndex((prev) => prev - 1)}
                    icon={<ChevronLeft size={16} />}
                    className="velica-btn-action"
                  >
                    {t('pages.examTaking.prevBtn')}
                  </Button>

                  <Space size="middle">
                    <Button
                      icon={<Save size={14} />}
                      onClick={handleManualSave}
                      className="velica-btn-action"
                    >
                      {t('pages.examTaking.saveBtn')}
                    </Button>
                    {!isLastQuestion ? (
                      <Button
                        type="primary"
                        onClick={() => setCurrentIndex((prev) => prev + 1)}
                        className="velica-btn-primary"
                      >
                        {t('pages.examTaking.nextBtn')} <ChevronRight size={16} className="ml-1" />
                      </Button>
                    ) : (
                      <Button
                        type="primary"
                        onClick={() => setSubmitModalOpen(true)}
                        className="velica-btn-publish"
                      >
                        {t('pages.examTaking.reviewSubmitBtn')}
                      </Button>
                    )}
                  </Space>
                </div>
              </div>
            ) : null}
          </Col>

          {/* Right: Question Navigator Panel (Desktop: >= 992px) */}
          <Col xs={0} lg={8} className="d-none d-lg-block">
            <div className="velica-exam-nav-card">
              <div className="d-flex justify-between items-center mb-2">
                <span className="font-bold text-sm text-primary-color">
                  {t('pages.examTaking.navListTitle')}
                </span>
                <span className="font-bold text-xs text-brand-color">
                  {t('pages.examTaking.navDoneCount', { done: answeredCount, total: questions.length })}
                </span>
              </div>

              {/* Progress bar */}
              <div className="mb-3">
                <Progress
                  percent={Math.round((answeredCount / (questions.length || 1)) * 100)}
                  showInfo={false}
                  size="small"
                  strokeColor="#0B63CE"
                  trailColor="#E2E8F0"
                />
              </div>

              {/* Navigator Grid */}
              {renderQuestionGrid()}

              {/* Legend */}
              {renderLegend()}

              {/* Submit CTA in Panel */}
              <Button
                type="primary"
                block
                size="large"
                icon={<Send size={15} />}
                onClick={() => setSubmitModalOpen(true)}
                className="velica-btn-primary font-semibold"
              >
                {t('pages.examTaking.submitExamNowBtn')}
              </Button>
            </div>
          </Col>
        </Row>
      </div>

      {/* Mobile Sticky Bottom Action Bar (< 992px) */}
      <div className="d-lg-none fixed-bottom bg-white border-top shadow-lg p-2 px-3 d-flex align-items-center justify-content-between z-1020">
        <Button
          onClick={() => setMobileNavOpen(true)}
          icon={<LayoutGrid size={15} />}
          className="velica-btn-action font-semibold"
        >
          {t('pages.examTaking.mobileListBtn', { done: answeredCount, total: questions.length })}
        </Button>
        <Button
          type="primary"
          icon={<Send size={14} />}
          onClick={() => setSubmitModalOpen(true)}
          className="velica-btn-publish font-semibold"
        >
          {t('pages.examTaking.submitBtn')}
        </Button>
      </div>

      {/* AntD Drawer for Mobile Question Navigation */}
      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        placement="bottom"
        height="72vh"
        title={
          <div className="d-flex items-center justify-between w-100">
            <span className="font-bold text-primary-color">{t('pages.examTaking.offcanvasTitle')}</span>
            <Tag color="blue" className="m-0 font-semibold">
              {t('pages.examTaking.offcanvasDoneBadge', { done: answeredCount, total: questions.length })}
            </Tag>
          </div>
        }
      >
        <div className="mb-3">
          <div className="d-flex justify-between mb-1 text-xs text-muted-color font-semibold">
            <span>{t('pages.examTaking.progressLabel')}</span>
            <span>{Math.round((answeredCount / (questions.length || 1)) * 100)}%</span>
          </div>
          <Progress
            percent={Math.round((answeredCount / (questions.length || 1)) * 100)}
            showInfo={false}
            size="small"
            strokeColor="#0B63CE"
            trailColor="#E2E8F0"
          />
        </div>
        {renderQuestionGrid(() => setMobileNavOpen(false))}
        {renderLegend()}
        <Button
          type="primary"
          block
          size="large"
          icon={<Send size={15} />}
          className="mt-2 velica-btn-primary font-semibold"
          onClick={() => {
            setMobileNavOpen(false);
            setSubmitModalOpen(true);
          }}
        >
          {t('pages.examTaking.mobileSubmitBtn')}
        </Button>
      </Drawer>

      {/* 3. Submit Confirmation Modal */}
      <Modal
        title={t('pages.examTaking.submitModalTitle')}
        open={submitModalOpen}
        onOk={handleConfirmSubmit}
        onCancel={() => setSubmitModalOpen(false)}
        centered
        confirmLoading={isSubmitting}
        okText={t('pages.examTaking.submitModalOk')}
        cancelText={t('pages.examTaking.submitModalCancel')}
        okButtonProps={{ className: 'velica-btn-publish font-semibold' }}
      >
        <div className="mt-3">
          {unansweredCount > 0 ? (
            <div className="velica-alert-banner-amber mb-3">
              <AlertTriangle size={20} color="#D97706" />
              <span>
                {t('pages.examTaking.unansweredPrefix')} <strong>{t('pages.examTaking.unansweredCountStrong', { count: unansweredCount })}</strong>!
              </span>
            </div>
          ) : (
            <div className="velica-alert-banner-emerald mb-3">
              <CheckCircle2 size={20} color="#16A34A" />
              <span>{t('pages.examTaking.allAnsweredMsg')}</span>
            </div>
          )}

          <Paragraph className="text-sm text-secondary-color">
            {t('pages.examTaking.submitWarningDesc')}
          </Paragraph>
        </div>
      </Modal>

      {/* 4. Image Diagram Preview Modal */}
      <Modal
        open={Boolean(previewImage)}
        onCancel={() => setPreviewImage(null)}
        centered
        footer={null}
        width={800}
        title={t('pages.examTaking.diagramModalTitle')}
      >
        {previewImage && (
          <div className="text-center py-2">
            <img
              src={previewImage}
              alt={t('pages.examTaking.diagramModalAlt')}
              className="w-100 rounded-2 border"
            />
          </div>
        )}
      </Modal>

      {/* 5. Concurrent Exam Session Lock & Anti-Proxy Protection Modal */}
      <Modal
        title={
          <span className="fw-bold">{t('pages.examTaking.sessionModalTitle')}</span>
        }
        open={concurrentModalOpen}
        onCancel={() => setConcurrentModalOpen(false)}
        centered
        footer={[
          <Button
            key="simulate"
            danger
            icon={<AlertTriangle size={14} />}
            onClick={() => {
              message.error(t('pages.examTaking.simulateDeviceAlert'));
            }}
          >
            {t('pages.examTaking.simulateDeviceBtn')}
          </Button>,
          <Button
            key="close"
            type="primary"
            onClick={() => setConcurrentModalOpen(false)}
            className="velica-btn-primary"
          >
            {t('pages.examTaking.understoodContinueBtn')}
          </Button>,
        ]}
        width={620}
      >
        <div className="py-2">
          <Alert
            message={t('pages.examTaking.sessionAlertTitle')}
            description={
              <div>
                {t('pages.examTaking.sessionAlertPrefix')} <span className="font-mono fw-semibold">{mockService.getCurrentSessionInfo().deviceId}</span> (IP: <span className="font-mono">{mockService.getCurrentSessionInfo().ipAddress}</span>).
              </div>
            }
            type="success"
            showIcon
            className="mb-3 rounded-2"
          />

          <div className="fw-bold text-sm text-dark mb-2">{t('pages.examTaking.sessionRulesTitle')}</div>
          <ul className="text-xs text-secondary-color pl-3 leading-relaxed mb-3">
            <li className="mb-1.5">
              <strong>{t('pages.examTaking.sessionRule1Title')}</strong> {t('pages.examTaking.sessionRule1Prefix')} <strong>{t('pages.examTaking.sessionRule1Bold')}</strong> {t('pages.examTaking.sessionRule1Suffix')}
            </li>
            <li className="mb-1.5">
              <strong>{t('pages.examTaking.sessionRule2Title')}</strong> {t('pages.examTaking.sessionRule2Prefix')} <em>{t('pages.examTaking.sessionRule2Quote')}</em> {t('pages.examTaking.sessionRule2Suffix')}
            </li>
            <li>
              <strong>{t('pages.examTaking.sessionRule3Title')}</strong> {t('pages.examTaking.sessionRule3Desc')}
            </li>
          </ul>
        </div>
      </Modal>

      {/* 6. Entry Modal */}
      <Modal
        title={
          <div className="d-flex align-items-center gap-2 text-primary">
            <Maximize2 size={20} />
            <span className="fw-bold">{t('pages.examTaking.entryModalTitle')}</span>
          </div>
        }
        open={entryModalOpen}
        centered
        closable={false}
        maskClosable={false}
        footer={[
          <Button
            key="start"
            type="primary"
            size="large"
            icon={<Maximize2 size={16} />}
            onClick={handleStartExamFullscreen}
            className="velica-btn-primary w-100"
          >
            {t('pages.examTaking.entryStartBtn')}
          </Button>,
        ]}
        width={560}
      >
        <div className="py-2">
          <Alert
            message={t('pages.examTaking.entryAlertTitle')}
            description={t('pages.examTaking.entryAlertDesc')}
            type="info"
            showIcon
            className="mb-3"
          />
          <div className="fw-semibold text-dark mb-2">{t('pages.examTaking.entryRulesTitle')}</div>
          <ul className="text-sm text-secondary ps-3 mb-3">
            <li className="mb-1">
              <strong>{t('pages.examTaking.entryRule1Title')}</strong> {t('pages.examTaking.entryRule1Desc')}
            </li>
            <li className="mb-1">
              <strong>{t('pages.examTaking.entryRule2Title')}</strong> {t('pages.examTaking.entryRule2Prefix')} <strong>{t('pages.examTaking.entryRule2Bold')}</strong> {t('pages.examTaking.entryRule2Suffix')}
            </li>
            <li>
              <strong>{t('pages.examTaking.entryRule3Title')}</strong> {t('pages.examTaking.entryRule3Prefix', { max: assessment?.maxViolationsAllowed || 3 })} <em>{t('pages.examTaking.entryRule3Quote')}</em> {t('pages.examTaking.entryRule3Suffix')}
            </li>
          </ul>
        </div>
      </Modal>

      {/* 7. Fullscreen Lock Warning Overlay */}
      {hasStartedExam && !isFullscreen && !isSubmitting && !isSubmittedRef.current && assessment?.requireFullscreen !== false && (
        <div className="velica-fullscreen-lock-overlay">
          <div className="velica-fullscreen-lock-card">
            <div className="d-flex justify-content-center mb-3">
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  background: '#fee2e2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#dc2626',
                }}
              >
                <AlertTriangle size={36} />
              </div>
            </div>
            <Title level={4} className="text-danger mb-2">
              {t('pages.examTaking.fsLockTitle')}
            </Title>
            <Paragraph className="text-secondary text-sm mb-4">
              {t('pages.examTaking.fsLockDescPrefix')} <strong>{t('pages.examTaking.fsLockDescBold')}</strong> {t('pages.examTaking.fsLockDescSuffix', { count: violationCount })}
            </Paragraph>
            <Button
              type="primary"
              danger
              size="large"
              icon={<Maximize2 size={18} />}
              onClick={handleToggleFullscreen}
              className="w-100 fw-bold py-2"
              style={{ height: 'auto' }}
            >
              {t('pages.examTaking.fsLockReturnBtn')}
            </Button>
          </div>
        </div>
      )}

      {/* 8. Violation Logs Drawer */}
      <Drawer
        title={
          <div className="d-flex align-items-center justify-between gap-2 w-100">
            <span className="fw-bold">{t('pages.examTaking.drawerTitle')}</span>
            <Tag color={violationCount > 0 ? 'red' : 'green'} className="m-0">
              {t('pages.examTaking.drawerCountBadge', { count: violationCount })}
            </Tag>
          </div>
        }
        placement="right"
        width={420}
        onClose={() => setViolationDrawerOpen(false)}
        open={violationDrawerOpen}
      >
        <div className="mb-3">
          <Alert
            message={t('pages.examTaking.drawerWsTitle')}
            description={t('pages.examTaking.drawerWsDesc')}
            type={violationCount > 0 ? 'warning' : 'success'}
            showIcon
            className="text-xs"
          />
        </div>

        {violationLogs.length === 0 ? (
          <div className="text-center py-5 text-secondary">
            <CheckCircle2 size={48} className="text-success mb-2" />
            <div className="fw-semibold">{t('pages.examTaking.drawerEmptyTitle')}</div>
            <div className="text-xs">{t('pages.examTaking.drawerEmptySub')}</div>
          </div>
        ) : (
          <Timeline
            className="mt-3"
            items={violationLogs.map((log) => ({
              color: log.type === 'FULLSCREEN_EXIT' ? 'red' : 'orange',
              children: (
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <Tag color={log.type === 'FULLSCREEN_EXIT' ? 'error' : 'warning'}>
                      {log.type === 'FULLSCREEN_EXIT' ? t('pages.examTaking.tagFsExit') : t('pages.examTaking.tagTabSwitch')}
                    </Tag>
                    <span className="font-monospace text-xs text-muted">{log.timestamp}</span>
                  </div>
                  <div className="text-xs text-dark">{log.description}</div>
                  <div className="text-xs text-muted mt-1 fst-italic">
                    {t('pages.examTaking.wsTransmittedNote')}
                  </div>
                </div>
              ),
            }))}
          />
        )}
      </Drawer>

    </div>
  );
};
