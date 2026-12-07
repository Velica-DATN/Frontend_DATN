import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  Button,
  Row,
  Col,
  Checkbox,
  Select,
  Input,
  InputNumber,
  Slider,
  Tag,
  Segmented,
  Tooltip,
  Space,
  message,
} from 'antd';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { Question, Syllabus } from '../../../interfaces/velica.interfaces';
import { useTranslation } from 'react-i18next';
import { SCORING_SCALE_CATALOG } from '../../../constants/catalogConstants';
import { QUESTION_TYPE } from '../../../constants/assessmentConstants';
import { MathRenderer } from '../MathRenderer/MathRenderer';
import { mockService } from '../../../api/mocks/mockService';

export interface GeneratedExamResult {
  questions: Question[];
  scores: Record<string, number>;
  targetMaxScore: number;
}

interface RandomExamGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  bankQuestions: Question[];
  targetMaxScore?: number;
  onApply: (result: GeneratedExamResult) => void;
}

const DIFFICULTY_PROFILES = {
  EASY: {
    id: 'EASY',
    nameKey: 'components.randomExam.profEasyName',
    weights: { EASY: 50, MEDIUM: 30, HARD: 20, VERY_HARD: 0 },
  },
  STANDARD: {
    id: 'STANDARD',
    nameKey: 'components.randomExam.profStdName',
    weights: { EASY: 30, MEDIUM: 40, HARD: 20, VERY_HARD: 10 },
  },
  HARD: {
    id: 'HARD',
    nameKey: 'components.randomExam.profHardName',
    weights: { EASY: 10, MEDIUM: 30, HARD: 40, VERY_HARD: 20 },
  },
  CUSTOM: {
    id: 'CUSTOM',
    nameKey: 'components.randomExam.profCustomName',
    weights: { EASY: 25, MEDIUM: 35, HARD: 25, VERY_HARD: 15 },
  },
};

export const RandomExamGeneratorModal: React.FC<RandomExamGeneratorModalProps> = ({
  open,
  onClose,
  bankQuestions,
  targetMaxScore = 10,
  onApply,
}) => {
  const { t } = useTranslation();

  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [activeTab, setActiveTab] = useState<'config' | 'result'>('config');
  const [selectedClos, setSelectedClos] = useState<string[]>([]);
  const [totalQuestionsCount, setTotalQuestionsCount] = useState<number>(5);
  const [difficultyProfile, setDifficultyProfile] = useState<keyof typeof DIFFICULTY_PROFILES>('STANDARD');
  const [customWeights, setCustomWeights] = useState({ EASY: 30, MEDIUM: 40, HARD: 20, VERY_HARD: 10 });
  const [questionTypeFilter, setQuestionTypeFilter] = useState<'ALL' | 'OBJECTIVE_ONLY' | 'ESSAY_ONLY'>('ALL');
  const [maxScoreTarget, setMaxScoreTarget] = useState<number>(targetMaxScore);

  const [generatedQuestions, setGeneratedQuestions] = useState<Question[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [replaceSearch, setReplaceSearch] = useState('');
  const [replaceScope, setReplaceScope] = useState<'MATCHING' | 'ALL_BANK'>('MATCHING');

  const getQuestionClo = (q: Question): string => {
    if (q.cloId) return q.cloId;
    if (q.lessonId === 'les-1') return 'CLO1';
    if (q.lessonId === 'les-2') return 'CLO2';
    if (q.lessonId === 'les-3') return 'CLO3';
    return 'CLO1';
  };

  useEffect(() => {
    if (!open) return;
    mockService.getSyllabi().then((list) => {
      setSyllabi(list);
    });
  }, [open]);

  const availableClos = useMemo(() => {
    const map = new Map<string, { id: string; name: string; desc: string }>();
    syllabi.forEach((syl) => {
      (syl.learningObjectives || []).forEach((clo) => {
        if (!map.has(clo.code)) {
          map.set(clo.code, {
            id: clo.code,
            name: `${clo.code}: ${clo.description}`,
            desc: clo.description,
          });
        }
      });
    });
    bankQuestions.forEach((q) => {
      const code = getQuestionClo(q);
      if (!map.has(code)) {
        map.set(code, { id: code, name: code, desc: code });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
  }, [syllabi, bankQuestions]);

  useEffect(() => {
    if (availableClos.length > 0 && selectedClos.length === 0) {
      setSelectedClos(availableClos.map((c) => c.id));
    }
  }, [availableClos]);

  const bankCloCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    availableClos.forEach((c) => {
      counts[c.id] = 0;
    });
    bankQuestions.forEach((q) => {
      const clo = getQuestionClo(q);
      counts[clo] = (counts[clo] || 0) + 1;
    });
    return counts;
  }, [bankQuestions, availableClos]);

  const candidatePool = useMemo(() => {
    return bankQuestions.filter((q) => {
      const clo = getQuestionClo(q);
      if (!selectedClos.includes(clo)) return false;

      if (questionTypeFilter === 'OBJECTIVE_ONLY') {
        if (q.type === QUESTION_TYPE.ESSAY) return false;
      } else if (questionTypeFilter === 'ESSAY_ONLY') {
        if (q.type !== QUESTION_TYPE.ESSAY) return false;
      }

      return true;
    });
  }, [bankQuestions, selectedClos, questionTypeFilter]);

  const currentWeights = useMemo(() => {
    if (difficultyProfile === 'CUSTOM') return customWeights;
    return DIFFICULTY_PROFILES[difficultyProfile].weights;
  }, [difficultyProfile, customWeights]);

  const handleGenerate = () => {
    if (selectedClos.length === 0) {
      message.warning(t('components.randomExam.needCloWarning'));
      return;
    }

    if (candidatePool.length === 0) {
      message.error(t('components.randomExam.noMatchError'));
      return;
    }

    setIsGenerating(true);

    setTimeout(() => {
      const targetCount = Math.min(totalQuestionsCount, candidatePool.length);

      const easyTarget = Math.round((currentWeights.EASY / 100) * targetCount);
      const mediumTarget = Math.round((currentWeights.MEDIUM / 100) * targetCount);
      const hardTarget = Math.round((currentWeights.HARD / 100) * targetCount);
      const veryHardTarget = Math.max(0, targetCount - (easyTarget + mediumTarget + hardTarget));

      const targetByDiff: Record<string, number> = {
        EASY: easyTarget,
        MEDIUM: mediumTarget,
        HARD: hardTarget,
        VERY_HARD: veryHardTarget,
      };

      const poolByDiff: Record<string, Question[]> = {
        EASY: [],
        MEDIUM: [],
        HARD: [],
        VERY_HARD: [],
      };

      candidatePool.forEach((q) => {
        if (poolByDiff[q.difficulty]) {
          poolByDiff[q.difficulty].push(q);
        } else {
          poolByDiff.MEDIUM.push(q);
        }
      });

      const shuffle = <T,>(arr: T[]): T[] => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      };

      const picked: Question[] = [];
      const pickedIds = new Set<string>();

      (['EASY', 'MEDIUM', 'HARD', 'VERY_HARD'] as const).forEach((diff) => {
        const shuffledPool = shuffle(poolByDiff[diff]);
        const want = targetByDiff[diff];
        const taken = shuffledPool.slice(0, want);
        taken.forEach((q) => {
          picked.push(q);
          pickedIds.add(q.id);
        });
      });

      if (picked.length < targetCount) {
        const leftovers = shuffle(candidatePool.filter((q) => !pickedIds.has(q.id)));
        const need = targetCount - picked.length;
        leftovers.slice(0, need).forEach((q) => {
          picked.push(q);
          pickedIds.add(q.id);
        });
      }

      const finalResult = shuffle(picked);
      setGeneratedQuestions(finalResult);
      setReplacingIndex(null);
      setReplaceSearch('');
      setIsGenerating(false);
      setActiveTab('result');
      message.success(t('components.randomExam.generatedSuccess', { count: finalResult.length }));
    }, 250);
  };

  const handleRemoveGeneratedQuestion = (indexToRemove: number) => {
    const next = generatedQuestions.filter((_, i) => i !== indexToRemove);
    setGeneratedQuestions(next);
    setReplacingIndex(null);
    message.success(t('components.randomExam.removeQuestionSuccess', { index: indexToRemove + 1 }));
    if (next.length === 0) {
      setActiveTab('config');
    }
  };

  const handleOpenReplacePicker = (indexToReplace: number) => {
    const existingIds = new Set(generatedQuestions.map((q) => q.id));
    const matchingCount = candidatePool.filter((q) => !existingIds.has(q.id)).length;
    setReplacingIndex(indexToReplace);
    setReplaceSearch('');
    setReplaceScope(matchingCount > 0 ? 'MATCHING' : 'ALL_BANK');
  };

  const handleConfirmReplaceQuestion = (replacement: Question) => {
    if (replacingIndex === null) return;
    const updated = [...generatedQuestions];
    updated[replacingIndex] = replacement;
    const replacedNum = replacingIndex + 1;
    setGeneratedQuestions(updated);
    setReplacingIndex(null);
    setReplaceSearch('');
    message.success(t('components.randomExam.replaceSuccess', { index: replacedNum }));
  };

  const handleRerollSingleQuestion = (indexToReplace: number) => {
    const targetQ = generatedQuestions[indexToReplace];
    const targetClo = getQuestionClo(targetQ);
    const existingIds = new Set(generatedQuestions.map((q) => q.id));

    let candidates = candidatePool.filter(
      (q) => !existingIds.has(q.id) && getQuestionClo(q) === targetClo && q.difficulty === targetQ.difficulty
    );
    if (candidates.length === 0) {
      candidates = candidatePool.filter((q) => !existingIds.has(q.id) && q.difficulty === targetQ.difficulty);
    }
    if (candidates.length === 0) {
      candidates = candidatePool.filter((q) => !existingIds.has(q.id) && getQuestionClo(q) === targetClo);
    }
    if (candidates.length === 0) {
      candidates = candidatePool.filter((q) => !existingIds.has(q.id));
    }

    if (candidates.length === 0) {
      message.info(t('components.randomExam.noSubInfo'));
      return;
    }

    const randomPick = candidates[Math.floor(Math.random() * candidates.length)];
    const updated = [...generatedQuestions];
    updated[indexToReplace] = randomPick;
    setGeneratedQuestions(updated);
    message.success(t('components.randomExam.rerollSuccess', { index: indexToReplace + 1 }));
  };

  const computedScores = useMemo(() => {
    if (generatedQuestions.length === 0) return {};
    const scores: Record<string, number> = {};

    const hasEssay = generatedQuestions.some((q) => q.type === QUESTION_TYPE.ESSAY);
    const hasMCQ = generatedQuestions.some((q) => q.type !== QUESTION_TYPE.ESSAY);

    if (hasEssay && hasMCQ) {
      const essayCount = generatedQuestions.filter((q) => q.type === QUESTION_TYPE.ESSAY).length;
      const mcqCount = generatedQuestions.length - essayCount;
      const essayPerQ = Number(((maxScoreTarget * 0.6) / essayCount).toFixed(1));
      const mcqPerQ = Number(((maxScoreTarget * 0.4) / mcqCount).toFixed(1));

      generatedQuestions.forEach((q) => {
        scores[q.id] = q.type === QUESTION_TYPE.ESSAY ? essayPerQ : mcqPerQ;
      });
    } else {
      const perQ = Number((maxScoreTarget / generatedQuestions.length).toFixed(2));
      generatedQuestions.forEach((q) => {
        scores[q.id] = perQ;
      });
    }

    return scores;
  }, [generatedQuestions, maxScoreTarget]);

  const handleApplyToExam = () => {
    if (generatedQuestions.length === 0) {
      message.warning(t('components.randomExam.needGenerateWarning'));
      return;
    }

    onApply({
      questions: generatedQuestions,
      scores: computedScores,
      targetMaxScore: maxScoreTarget,
    });
    onClose();
  };

  const generatedBreakdown = useMemo(() => {
    const diffs: Record<string, number> = { EASY: 0, MEDIUM: 0, HARD: 0, VERY_HARD: 0 };
    const clos: Record<string, number> = {};
    availableClos.forEach((c) => {
      clos[c.id] = 0;
    });

    generatedQuestions.forEach((q) => {
      if (diffs[q.difficulty] !== undefined) diffs[q.difficulty]++;
      const c = getQuestionClo(q);
      clos[c] = (clos[c] || 0) + 1;
    });

    return { diffs, clos };
  }, [generatedQuestions, availableClos]);

  const replaceTargetQuestion = replacingIndex !== null ? generatedQuestions[replacingIndex] || null : null;

  const replacePoolCounts = useMemo(() => {
    const existingIds = new Set(generatedQuestions.map((q) => q.id));
    return {
      matching: candidatePool.filter((q) => !existingIds.has(q.id)).length,
      allBank: bankQuestions.filter((q) => !existingIds.has(q.id)).length,
    };
  }, [generatedQuestions, candidatePool, bankQuestions]);

  const replaceCandidates = useMemo(() => {
    if (!replaceTargetQuestion) return [];
    const existingIds = new Set(generatedQuestions.map((q) => q.id));
    const source = replaceScope === 'MATCHING' ? candidatePool : bankQuestions;
    const targetClo = getQuestionClo(replaceTargetQuestion);
    const keyword = replaceSearch.trim().toLowerCase();

    return source
      .filter((q) => {
        if (existingIds.has(q.id)) return false;
        if (!keyword) return true;
        const clo = getQuestionClo(q).toLowerCase();
        return q.content.toLowerCase().includes(keyword) || clo.includes(keyword);
      })
      .sort((a, b) => {
        const aExact = getQuestionClo(a) === targetClo && a.difficulty === replaceTargetQuestion.difficulty ? 0 : 1;
        const bExact = getQuestionClo(b) === targetClo && b.difficulty === replaceTargetQuestion.difficulty ? 0 : 1;
        return aExact - bExact;
      });
  }, [replaceTargetQuestion, generatedQuestions, replaceScope, candidatePool, bankQuestions, replaceSearch]);

  const handleModalCancel = () => {
    setReplacingIndex(null);
    setReplaceSearch('');
    onClose();
  };

  return (
    <Modal
      centered
      title={t('components.randomExam.modalTitle')}
      open={open}
      onCancel={handleModalCancel}
      width={820}
      styles={{
        body: {
          maxHeight: '68vh',
          overflowY: 'auto',
          paddingTop: 8,
        },
      }}
      footer={
        activeTab === 'config' ? (
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs text-muted-color">
              {t('components.randomExam.poolCount')}{' '}
              <strong className="text-primary-color">
                {t('components.randomExam.countQ', { count: candidatePool.length })}
              </strong>
            </span>
            <div className="d-flex items-center gap-2">
              <Button onClick={handleModalCancel} className="velica-btn-action">
                {t('common.close')}
              </Button>
              {generatedQuestions.length > 0 && (
                <Button onClick={() => setActiveTab('result')} className="velica-btn-action">
                  {t('components.randomExam.resultTitle', { count: generatedQuestions.length })}
                </Button>
              )}
              <Button
                type="primary"
                onClick={handleGenerate}
                loading={isGenerating}
                className="velica-btn-primary"
              >
                {t('components.randomExam.generateNowBtn')}
              </Button>
            </div>
          </div>
        ) : replacingIndex !== null ? (
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <Button
              icon={<ArrowLeft size={14} />}
              onClick={() => {
                setReplacingIndex(null);
                setReplaceSearch('');
              }}
              className="velica-btn-action"
            >
              {t('components.randomExam.replaceBackBtn')}
            </Button>
            <Button onClick={handleModalCancel} className="velica-btn-action">
              {t('common.close')}
            </Button>
          </div>
        ) : (
          <div className="d-flex items-center justify-between flex-wrap gap-2">
            <Button
              icon={<ArrowLeft size={14} />}
              onClick={() => {
                setReplacingIndex(null);
                setActiveTab('config');
              }}
              className="velica-btn-action"
            >
              {t('common.back')}
            </Button>
            <div className="d-flex items-center gap-2">
              <Button
                icon={<RotateCcw size={14} />}
                onClick={handleGenerate}
                loading={isGenerating}
                className="velica-btn-action"
              >
                {t('components.randomExam.regenerateBtn')}
              </Button>
              <Button
                type="primary"
                icon={<CheckCircle2 size={15} />}
                onClick={handleApplyToExam}
                className="velica-btn-primary"
                disabled={generatedQuestions.length === 0}
              >
                {t('components.randomExam.applyBtn', { count: generatedQuestions.length })}
              </Button>
            </div>
          </div>
        )
      }
    >
      {/* Top 2-Step Segmented Switcher */}
      <div className="mb-3 d-flex items-center justify-between flex-wrap gap-2">
        <Segmented
          value={activeTab}
          onChange={(v) => {
            setReplacingIndex(null);
            setActiveTab(v as 'config' | 'result');
          }}
          options={[
            { label: t('components.randomExam.presetLabel').replace(':', ''), value: 'config' },
            {
              label: t('components.randomExam.resultTitle', { count: generatedQuestions.length }),
              value: 'result',
              disabled: generatedQuestions.length === 0,
            },
          ]}
        />
        <Tag color="geekblue" className="m-0 font-semibold">
          {t('components.randomExam.totalScoreTag', { score: maxScoreTarget })}
        </Tag>
      </div>

      {activeTab === 'config' ? (
        <Row gutter={[16, 16]}>
          {/* Left Column: CLO Selection & Question Type */}
          <Col xs={24} md={11}>
            <div className="p-3 bg-light border rounded-2 mb-3">
              <div className="d-flex justify-between items-center mb-2">
                <span className="font-bold text-xs text-primary-color">
                  {t('components.randomExam.card1Title')}
                </span>
                <Button
                  type="link"
                  size="small"
                  className="p-0 text-xs font-semibold"
                  style={{ height: 'auto' }}
                  onClick={() => {
                    if (selectedClos.length === availableClos.length) setSelectedClos([]);
                    else setSelectedClos(availableClos.map((c) => c.id));
                  }}
                >
                  {selectedClos.length === availableClos.length
                    ? t('components.randomExam.deselectAll')
                    : t('components.randomExam.selectAll')}
                </Button>
              </div>

              <div className="d-flex flex-col gap-2">
                {availableClos.map((clo) => {
                  const isChecked = selectedClos.includes(clo.id);
                  const countInBank = bankCloCounts[clo.id] || 0;

                  return (
                    <Tooltip key={clo.id} title={clo.desc} placement="right">
                      <div
                        onClick={() => {
                          if (isChecked) setSelectedClos(selectedClos.filter((c) => c !== clo.id));
                          else setSelectedClos([...selectedClos, clo.id]);
                        }}
                        className="p-2 rounded-2 d-flex items-center justify-between gap-2 cursor-pointer"
                        style={{
                          backgroundColor: isChecked ? '#EFF6FF' : '#FFFFFF',
                          border: `1px solid ${isChecked ? '#3B82F6' : '#E2E8F0'}`,
                        }}
                      >
                        <div className="d-flex items-center gap-2" style={{ minWidth: 0, flex: 1 }}>
                          <Checkbox checked={isChecked} />
                          <span className="font-semibold text-xs text-primary-color text-truncate">
                            {clo.name}
                          </span>
                        </div>
                        <Tag color={countInBank > 0 ? 'blue' : 'default'} className="m-0 text-2xs font-semibold">
                          {t('components.randomExam.countQ', { count: countInBank })}
                        </Tag>
                      </div>
                    </Tooltip>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-light border rounded-2">
              <div className="font-bold text-xs text-primary-color mb-2">
                {t('components.randomExam.card4Title')}
              </div>
              <Segmented
                block
                size="small"
                value={questionTypeFilter}
                onChange={(v) => setQuestionTypeFilter(v as 'ALL' | 'OBJECTIVE_ONLY' | 'ESSAY_ONLY')}
                options={[
                  { label: t('common.all'), value: 'ALL' },
                  { label: t('pages.assessmentBuilder.mcqGroupTag'), value: 'OBJECTIVE_ONLY' },
                  { label: t('pages.assessmentBuilder.essayGroupTag'), value: 'ESSAY_ONLY' },
                ]}
              />
            </div>
          </Col>

          {/* Right Column: Size, Scale & Difficulty */}
          <Col xs={24} md={13}>
            <div className="p-3 bg-light border rounded-2 mb-3">
              <div className="font-bold text-xs text-primary-color mb-2">
                {t('components.randomExam.card2Title')}
              </div>

              <Row gutter={[12, 10]} align="bottom">
                <Col xs={24} sm={12}>
                  <div className="text-xs font-semibold text-secondary-color mb-1.5">
                    {t('components.randomExam.qCountLabel')}
                  </div>
                  <div className="d-flex gap-1 mb-2 flex-wrap">
                    {[5, 10, 20, 30].map((num) => (
                      <Button
                        key={num}
                        size="small"
                        type={totalQuestionsCount === num ? 'primary' : 'default'}
                        onClick={() => setTotalQuestionsCount(num)}
                      >
                        {num}
                      </Button>
                    ))}
                  </div>
                  <InputNumber
                    min={1}
                    max={Math.max(30, candidatePool.length)}
                    value={totalQuestionsCount}
                    onChange={(v) => setTotalQuestionsCount(v || 5)}
                    className="w-100"
                    addonAfter={t('components.randomExam.qUnit')}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  <div className="text-xs font-semibold text-secondary-color mb-1.5">
                    {t('components.randomExam.scaleLabel')}
                  </div>
                  <Select
                    className="w-100"
                    value={maxScoreTarget}
                    onChange={(v: number) => setMaxScoreTarget(v)}
                    options={SCORING_SCALE_CATALOG.map((item) => ({
                      value: item.value,
                      label: t(item.labelKey),
                    }))}
                  />
                </Col>
              </Row>
            </div>

            <div className="p-3 bg-light border rounded-2">
              <div className="font-bold text-xs text-primary-color mb-2">
                {t('components.randomExam.card3Title')}
              </div>

              <Row gutter={[8, 8]}>
                {(Object.keys(DIFFICULTY_PROFILES) as (keyof typeof DIFFICULTY_PROFILES)[]).map((key) => {
                  const prof = DIFFICULTY_PROFILES[key];
                  const isSelected = difficultyProfile === key;

                  return (
                    <Col xs={24} sm={12} key={key}>
                      <div
                        onClick={() => setDifficultyProfile(key)}
                        className="p-2.5 rounded-2 cursor-pointer h-100"
                        style={{
                          backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                          border: `1.5px solid ${isSelected ? '#0B63CE' : '#E2E8F0'}`,
                        }}
                      >
                        <div className="font-bold text-xs text-primary-color mb-1">
                          {t(prof.nameKey)}
                        </div>
                        {key !== 'CUSTOM' && (
                          <div className="text-2xs text-secondary-color font-mono">
                            {prof.weights.EASY}% / {prof.weights.MEDIUM}% / {prof.weights.HARD}% / {prof.weights.VERY_HARD}%
                          </div>
                        )}
                      </div>
                    </Col>
                  );
                })}
              </Row>

              {difficultyProfile === 'CUSTOM' && (
                <div className="p-2.5 bg-white rounded-2 border mt-2">
                  <Row gutter={[12, 4]}>
                    <Col span={12}>
                      <div className="d-flex justify-between text-2xs">
                        <span>{t('components.randomExam.customEasy')}</span>
                        <strong>{customWeights.EASY}%</strong>
                      </div>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        value={customWeights.EASY}
                        onChange={(v) => setCustomWeights((prev) => ({ ...prev, EASY: v }))}
                        className="my-1"
                      />
                    </Col>
                    <Col span={12}>
                      <div className="d-flex justify-between text-2xs">
                        <span>{t('components.randomExam.customMedium')}</span>
                        <strong>{customWeights.MEDIUM}%</strong>
                      </div>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        value={customWeights.MEDIUM}
                        onChange={(v) => setCustomWeights((prev) => ({ ...prev, MEDIUM: v }))}
                        className="my-1"
                      />
                    </Col>
                    <Col span={12}>
                      <div className="d-flex justify-between text-2xs">
                        <span>{t('components.randomExam.customHard')}</span>
                        <strong>{customWeights.HARD}%</strong>
                      </div>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        value={customWeights.HARD}
                        onChange={(v) => setCustomWeights((prev) => ({ ...prev, HARD: v }))}
                        className="my-1"
                      />
                    </Col>
                    <Col span={12}>
                      <div className="d-flex justify-between text-2xs">
                        <span>{t('components.randomExam.customVeryHard')}</span>
                        <strong>{customWeights.VERY_HARD}%</strong>
                      </div>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        value={customWeights.VERY_HARD}
                        onChange={(v) => setCustomWeights((prev) => ({ ...prev, VERY_HARD: v }))}
                        className="my-1"
                      />
                    </Col>
                  </Row>
                </div>
              )}
            </div>
          </Col>
        </Row>
      ) : replaceTargetQuestion && replacingIndex !== null ? (
        <div>
          {/* Manual Replacement Picker View */}
          <div className="p-2.5 bg-light rounded-2 border mb-3">
            <div className="d-flex items-center justify-between flex-wrap gap-2 mb-1.5">
              <span className="font-bold text-xs text-primary-color">
                {t('components.randomExam.replacePickerTitle', { index: replacingIndex + 1 })}
              </span>
              <Space size={4} wrap>
                <Tag color="blue" className="m-0 text-2xs font-semibold">
                  {getQuestionClo(replaceTargetQuestion)}
                </Tag>
                <Tag color="default" className="m-0 text-2xs">
                  {t(`categories.difficulties.${replaceTargetQuestion.difficulty}`)}
                </Tag>
                <Tag color="default" className="m-0 text-2xs">
                  {t(`categories.questionTypes.${replaceTargetQuestion.type}`)}
                </Tag>
              </Space>
            </div>
            <div className="text-xs text-secondary-color">
              <MathRenderer content={replaceTargetQuestion.content} />
            </div>
          </div>

          <div className="d-flex items-center justify-between flex-wrap gap-2 mb-3">
            <Input
              allowClear
              prefix={<Search size={14} className="text-muted-color" />}
              placeholder={t('components.randomExam.replaceSearchPlaceholder')}
              value={replaceSearch}
              onChange={(e) => setReplaceSearch(e.target.value)}
              style={{ flex: 1, minWidth: 220 }}
            />
            <Segmented
              size="small"
              value={replaceScope}
              onChange={(v) => setReplaceScope(v as 'MATCHING' | 'ALL_BANK')}
              options={[
                {
                  label: t('components.randomExam.replaceScopeMatching', { count: replacePoolCounts.matching }),
                  value: 'MATCHING',
                },
                {
                  label: t('components.randomExam.replaceScopeAll', { count: replacePoolCounts.allBank }),
                  value: 'ALL_BANK',
                },
              ]}
            />
          </div>

          {replaceCandidates.length === 0 ? (
            <div className="text-center py-5 border rounded-2 bg-light text-xs text-muted-color">
              {t('components.randomExam.replaceEmpty')}
            </div>
          ) : (
            <div className="d-flex flex-col gap-2">
              {replaceCandidates.map((cand) => {
                const candClo = getQuestionClo(cand);
                const isExactMatch =
                  candClo === getQuestionClo(replaceTargetQuestion) &&
                  cand.difficulty === replaceTargetQuestion.difficulty;

                return (
                  <div
                    key={cand.id}
                    className="p-3 bg-white rounded-2 border d-flex items-start justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="d-flex items-center gap-1.5 flex-wrap mb-1.5">
                        <Tag color="blue" className="font-semibold text-2xs m-0">
                          {candClo}
                        </Tag>
                        <Tag
                          color={
                            cand.difficulty === 'EASY'
                              ? 'green'
                              : cand.difficulty === 'MEDIUM'
                              ? 'blue'
                              : cand.difficulty === 'HARD'
                              ? 'orange'
                              : 'red'
                          }
                          className="text-2xs m-0"
                        >
                          {t(`categories.difficulties.${cand.difficulty}`)}
                        </Tag>
                        <Tag color="default" className="text-2xs m-0">
                          {t(`categories.questionTypes.${cand.type}`)}
                        </Tag>
                        {isExactMatch && (
                          <Tag color="cyan" className="text-2xs m-0 font-semibold">
                            {t('components.randomExam.replaceExactMatchTag')}
                          </Tag>
                        )}
                      </div>
                      <div className="text-xs text-primary-color font-medium lh-base">
                        <MathRenderer content={cand.content} />
                      </div>
                    </div>

                    <Button
                      size="small"
                      type="primary"
                      onClick={() => handleConfirmReplaceQuestion(cand)}
                      className="velica-btn-primary shrink-0"
                    >
                      {t('components.randomExam.replacePickBtn')}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div>
          {/* Compact Summary Bar */}
          <div className="p-2.5 bg-light rounded-2 border mb-3 d-flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="d-flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-primary-color">
                {t('components.randomExam.breakdownTitle')}
              </span>
              <span className="text-secondary-color">
                {t('categories.difficulties.EASY')}: <strong>{generatedBreakdown.diffs.EASY}</strong>
                {' · '}
                {t('categories.difficulties.MEDIUM')}: <strong>{generatedBreakdown.diffs.MEDIUM}</strong>
                {' · '}
                {t('categories.difficulties.HARD')}: <strong>{generatedBreakdown.diffs.HARD}</strong>
                {' · '}
                {t('categories.difficulties.VERY_HARD')}: <strong>{generatedBreakdown.diffs.VERY_HARD}</strong>
              </span>
            </div>
            <div className="d-flex items-center gap-1.5 flex-wrap">
              {Object.keys(generatedBreakdown.clos).map((code) => (
                <Tag key={code} color={generatedBreakdown.clos[code] > 0 ? 'blue' : 'default'} className="m-0 text-2xs">
                  {code}: {generatedBreakdown.clos[code]}
                </Tag>
              ))}
            </div>
          </div>

          {/* Clean Scannable Questions List */}
          <div className="d-flex flex-col gap-2">
            {generatedQuestions.map((q, idx) => {
              const clo = getQuestionClo(q);
              const qScore = computedScores[q.id] || 1;

              return (
                <div
                  key={q.id || idx}
                  className="p-3 bg-white rounded-2 border"
                >
                  <div className="d-flex justify-between items-center mb-1.5 flex-wrap gap-2">
                    <div className="d-flex items-center gap-1.5 flex-wrap">
                      <span className="badge bg-primary text-white text-2xs font-bold">
                        {t('components.randomExam.questionBadge', { num: idx + 1 })}
                      </span>
                      <Tag color="blue" className="font-semibold text-2xs m-0">
                        {clo}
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
                        className="text-2xs m-0"
                      >
                        {t(`categories.difficulties.${q.difficulty}`)}
                      </Tag>
                      <Tag color="default" className="text-2xs m-0">
                        {t(`categories.questionTypes.${q.type}`)}
                      </Tag>
                      <Tag color="gold" className="font-bold text-2xs m-0">
                        {t('components.randomExam.pointsBadge', { score: qScore })}
                      </Tag>
                    </div>

                    <div className="d-flex items-center gap-2 shrink-0">
                      <Tooltip title={t('components.randomExam.rerollRandomTooltip')}>
                        <Button
                          size="small"
                          type="text"
                          icon={<RefreshCw size={13} className="text-brand-color" />}
                          onClick={() => handleRerollSingleQuestion(idx)}
                          className="text-xs font-semibold text-brand-color px-1.5"
                        >
                          {t('components.randomExam.rerollShortBtn')}
                        </Button>
                      </Tooltip>

                      <Tooltip title={t('components.randomExam.chooseReplaceTooltip')}>
                        <Button
                          size="small"
                          type="text"
                          icon={<ArrowLeftRight size={13} className="text-brand-color" />}
                          onClick={() => handleOpenReplacePicker(idx)}
                          className="text-xs font-semibold text-brand-color px-1.5"
                        >
                          {t('components.randomExam.chooseReplaceBtn')}
                        </Button>
                      </Tooltip>

                      <Tooltip title={t('components.randomExam.removeQuestionTooltip')}>
                        <Button
                          size="small"
                          type="text"
                          danger
                          icon={<Trash2 size={13} />}
                          onClick={() => handleRemoveGeneratedQuestion(idx)}
                          className="text-xs font-semibold px-1.5"
                        >
                          {t('components.randomExam.removeQuestionBtn')}
                        </Button>
                      </Tooltip>
                    </div>
                  </div>

                  <div className="text-xs text-primary-color font-medium lh-base">
                    <MathRenderer content={q.content} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
};
