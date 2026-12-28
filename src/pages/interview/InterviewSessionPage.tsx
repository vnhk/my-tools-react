import {DIFFICULTY_COLORS} from './difficulty'
import {interviewDraft, sessionWriter} from './sessionWriter'
import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useNotification } from '../../components/ui/Notification'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import {TextField} from '../../components/fields/TextField'
import { TextArea } from '../../components/fields/TextArea'
import { interviewSessionsApi, InterviewSessionDetail, SessionQuestionDto, SessionCodingTaskDto } from '../../api/interview'
import styles from './InterviewSessionPage.module.css'

const ANSWER_STATUSES = [
    { value: 'NOT_ASKED', label: 'Not Asked', color: 'neutral' },
    { value: 'CORRECT', label: 'Correct', color: 'success' },
    { value: 'PARTIAL', label: 'Partial', color: 'warning' },
    { value: 'INCORRECT', label: 'Incorrect', color: 'danger' },
] as const

interface AnswerFieldsProps {
    label: string
    item: Pick<SessionQuestionDto, 'score' | 'notes'>
    max?: number
    onChange: (field: 'score' | 'notes', value: number | string) => void
    children?: ReactNode
}

function AnswerFields({label, item, max, onChange, children}: AnswerFieldsProps) {
    return <div onClick={event => event.stopPropagation()}>
        <div className={styles.statusRow}>
            {children}
            <TextField type="number" label="Score" aria-label={`${label} score`} className={styles.scoreInput}
                min={0} max={max} value={item.score ?? 0} onChange={event => {
                    const value = Math.max(0, Number(event.target.value))
                    onChange('score', max == null ? value : Math.min(value, max))
                }}/>
        </div>
        <TextArea rows={2} placeholder="Notes..." aria-label={`${label} notes`}
            value={item.notes ?? ''} onChange={event => onChange('notes', event.target.value)}/>
    </div>
}

export function InterviewSessionPage() {
    const { id } = useParams<{ id: string }>()
    return id ? <Session key={id} id={id} /> : null
}

function Session({id}: {id: string}) {
    const navigate = useNavigate()
    const { showSuccess, showError } = useNotification()

    const [session, setSession] = useState<InterviewSessionDetail | null>(null)
    const [loading, setLoading] = useState(true)
    const [questions, setQuestions] = useState<SessionQuestionDto[]>([])
    const [codingTasks, setCodingTasks] = useState<SessionCodingTaskDto[]>([])
    const [globalNotes, setGlobalNotes] = useState('')
    const [feedback, setFeedback] = useState('')
    const [openAnswerId, setOpenAnswerId] = useState<string | null>(null)
    const [aiDialogOpen, setAiDialogOpen] = useState(false)
    const [writer] = useState(() => sessionWriter(id))
    const [saving, setSaving] = useState<'session' | 'complete' | 'feedback' | null>(null)

    useEffect(() => {
        let active = true
        interviewSessionsApi.getById(id).then(({data}) => {
            if (!active) return
            setSession(data)
            setGlobalNotes(data.notes ?? '')
            setFeedback(data.feedback ?? '')
            setQuestions(data.sessionQuestions ?? [])
            setCodingTasks(data.sessionCodingTasks ?? [])
        }).catch(() => { if (active) showError('Failed to load session') })
          .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [id, showError])

    const readDraft = () => interviewDraft(globalNotes, questions, codingTasks)
    const latestDraft = useRef(readDraft)
    useLayoutEffect(() => { latestDraft.current = readDraft })

    useEffect(() => {
        if (session?.status !== 'IN_PROGRESS') return
        const timer = setInterval(() => {
            writer.autosave(latestDraft.current)
                .catch(() => showError('Automatic save failed. Please save your changes manually.'))
        }, 120_000)
        return () => clearInterval(timer)
    }, [session?.status, writer, showError])

    async function save(action: 'session' | 'complete' | 'feedback') {
        if (saving) return
        setSaving(action)
        const complete = action === 'complete'
        const feedbackOnly = action === 'feedback'
        try {
            const payload = feedbackOnly ? {feedback} : {
                ...readDraft(),
                status: complete ? 'COMPLETED' : undefined,
                feedback: session?.status === 'COMPLETED' ? feedback : undefined,
            }
            const {data} = await writer.save(payload)
            if (complete) setSession(data)
            showSuccess(complete ? 'Interview completed!' : feedbackOnly ? 'Feedback saved.' : 'Session saved.')
        } catch {
            showError(complete ? 'Failed to complete interview' : feedbackOnly ? 'Failed to save feedback' : 'Failed to save session')
        } finally {
            setSaving(null)
        }
    }

    const setQuestionField = (qId: string, field: keyof SessionQuestionDto, value: unknown) => {
        setQuestions(qs => qs.map(q => q.id === qId ? { ...q, [field]: value } : q))
    }

    const setCodingTaskField = (ctId: string, field: keyof SessionCodingTaskDto, value: unknown) => {
        setCodingTasks(cts => cts.map(ct => ct.id === ctId ? { ...ct, [field]: value } : ct))
    }

    const buildAiPrompt = () => {
        const relevant = questions.filter(q => q.answerStatus !== 'NOT_ASKED' || (q.notes ?? '').trim())
        let prompt = 'Please prepare a detailed evaluation of the candidate\'s technical skills based on the interview data provided below.\n\n'
        prompt += 'For each skill area listed in Main Skills and Secondary Skills, write a separate evaluation paragraph.\n'
        prompt += 'Take into account the candidate\'s score, answer quality, and any additional notes.\n'
        prompt += 'At the end, provide a short overall summary and a clear recommendation on whether the candidate should be selected.\n\n'
        prompt += '---\n\n'
        prompt += `MAIN SKILLS: ${session?.mainTags ?? '—'}\n`
        prompt += `SECONDARY SKILLS: ${session?.secondaryTags ?? '—'}\n\n`
        if (globalNotes.trim()) prompt += `INTERVIEW NOTES:\n${globalNotes.trim()}\n\n`
        prompt += 'QUESTIONS & ANSWERS:\n\n'
        for (const q of relevant) {
            prompt += `Question: ${q.questionName ?? '—'}\n`
            prompt += `Status: ${q.answerStatus}\n`
            prompt += `Score: ${q.score ?? 0} / ${q.maxPoints ?? '?'}\n`
            if ((q.notes ?? '').trim()) prompt += `Interviewer Notes: ${q.notes!.trim()}\n`
            prompt += '\n'
        }
        return prompt
    }

    const calcTotalScore = () => {
        const asked = questions.filter(q => q.answerStatus !== 'NOT_ASKED')
        const score = asked.reduce((s, q) => s + (q.score ?? 0), 0)
        const max = asked.reduce((s, q) => s + (q.maxPoints ?? 0), 0)
        return { score, max, pct: max > 0 ? Math.round(score / max * 100) : 0 }
    }

    const calcCodingScore = () => codingTasks.reduce((s, ct) => s + (ct.score ?? 0), 0)

    if (loading) return <div className={styles.page}><div className={styles.loading}>Loading...</div></div>
    if (!session) return <div className={styles.page}><div className={styles.loading}>Session not found.</div></div>

    const isCompleted = session.status === 'COMPLETED'

    const renderPlanSection = (planTemplate: string | null) => {
        if (!planTemplate?.trim()) return null
        const resolved = planTemplate
            .replace('{candidateName}', session.candidateName ?? '')
            .replace('{configName}', session.configName ?? '')
            .replace('{mainTags}', session.mainTags ?? '')
            .replace('{secondaryTags}', session.secondaryTags ?? '')
            .replace('{totalQuestions}', String(session.totalQuestions ?? 0))

        const parts = resolved.split(/(\{questions\}|\{codingTasks\})/g)
        return parts.map((part, i) => {
            if (part === '{questions}') return <div key={i}>{questions.map(q => renderQuestionCard(q))}</div>
            if (part === '{codingTasks}') return <div key={i}>{codingTasks.map(ct => renderCodingTaskCard(ct))}</div>
            if (!part.trim()) return null
            return (
                <div key={i} className={styles.scriptBlock}>
                    {part}
                </div>
            )
        })
    }

    const renderQuestionCard = (q: SessionQuestionDto) => {
        const diffColor = DIFFICULTY_COLORS[q.questionDifficulty ?? 1] ?? 'var(--color-text-secondary)'
        const isOpen = openAnswerId === q.id

        return (
            <div
                key={q.id}
                className={`${styles.questionCard} ${styles[`status_${q.answerStatus}`] ?? ''}`}
                onClick={() => {
                    if (!q.answerDetails) return
                    setOpenAnswerId(isOpen ? null : q.id)
                }}
            >
                <div className={styles.questionHeader}>
                    <span className={styles.questionNumber}>#{q.questionNumber}</span>
                    <span className={styles.questionName}>{q.questionName ?? '—'}</span>
                    <span className={styles.diffBadge} style={{ color: diffColor, borderColor: diffColor }}>
                        Lvl {q.questionDifficulty ?? '?'}
                    </span>
                    {q.questionTags && <span className={styles.tags}>{q.questionTags}</span>}
                    {(q.maxPoints ?? 0) > 0 && <span className={styles.points}>max {q.maxPoints} pts</span>}
                </div>

                {q.questionDetails && (
                    <div className={styles.questionText}>{q.questionDetails}</div>
                )}

                {q.answerDetails && isOpen && (
                    <div className={styles.answerBlock}>{q.answerDetails}</div>
                )}

                <AnswerFields label={`Question ${q.questionNumber}`} item={q} max={q.maxPoints ?? 100}
                    onChange={(field, value) => setQuestionField(q.id, field, value)}>
                    {ANSWER_STATUSES.map(s => (
                        <Button key={s.value} size="sm" aria-pressed={q.answerStatus === s.value}
                            className={q.answerStatus === s.value ? styles[`active_${s.color}`] : undefined}
                            onClick={() => setQuestionField(q.id, 'answerStatus', s.value)}>
                            {s.label}
                        </Button>
                    ))}
                </AnswerFields>
            </div>
        )
    }

    const renderCodingTaskCard = (ct: SessionCodingTaskDto) => (
        <div key={ct.id} className={styles.codingCard}>
            <div className={styles.questionHeader}>
                <span className={styles.codingNumber} style={{ color: 'var(--color-primary)' }}>#{ct.taskNumber}</span>
                <span className={styles.questionName}>{ct.codingTaskName ?? '—'}</span>
                <Badge color="primary">Coding Task</Badge>
            </div>

            {ct.initialCode && (
                <details className={styles.codeDetails}>
                    <summary>Initial Code</summary>
                    <pre className={styles.codeBlock}>{ct.initialCode}</pre>
                </details>
            )}
            {ct.exampleCode && (
                <details className={styles.codeDetails}>
                    <summary>Example Solution</summary>
                    <pre className={styles.codeBlock}>{ct.exampleCode}</pre>
                </details>
            )}
            {ct.taskQuestions && (
                <details className={styles.codeDetails}>
                    <summary>Task Questions</summary>
                    <div className={styles.questionText}>{ct.taskQuestions}</div>
                </details>
            )}

            <AnswerFields label={`Coding task ${ct.taskNumber}`} item={ct}
                onChange={(field, value) => setCodingTaskField(ct.id, field, value)}/>
        </div>
    )

    const { score, max, pct } = calcTotalScore()
    const codingScore = calcCodingScore()

    return (
        <div className={styles.page}>
            <div className={styles.sessionHeader}>
                <div className={styles.titleRow}>
                    <Button variant="ghost" size="sm" onClick={() => navigate('/interview/sessions')}>← Back</Button>
                    <h2 className={styles.title}>Interview: {session.candidateName}</h2>
                    <Badge color={session.status === 'IN_PROGRESS' ? 'info' : 'success'}>
                        {session.status.replace('_', ' ')}
                    </Badge>
                </div>
                <div className={styles.metaRow}>
                    Config: {session.configName} | Tags: {session.mainTags}{session.secondaryTags ? `, ${session.secondaryTags}` : ''} | Questions: {session.totalQuestions ?? 0}
                </div>
            </div>

            <fieldset className={styles.content} disabled={saving === 'complete'}>
                <TextArea label="Interview Notes" value={globalNotes} onChange={e => setGlobalNotes(e.target.value)}/>
                {session.planTemplate?.trim()
                    ? renderPlanSection(session.planTemplate)
                    : (
                        <>
                            {questions.map(q => renderQuestionCard(q))}
                            {codingTasks.length > 0 && (
                                <>
                                    <h3>Coding Tasks</h3>
                                    {codingTasks.map(ct => renderCodingTaskCard(ct))}
                                </>
                            )}
                        </>
                    )
                }
            </fieldset>

            <div className={styles.actions}>
                <Button variant="primary" size="sm" disabled={!!saving} onClick={() => save('session')}>Save</Button>
                {!isCompleted && (
                    <Button variant="success" size="sm" disabled={!!saving} onClick={() => save('complete')}>Complete Interview</Button>
                )}
                {isCompleted && (
                    <Button size="sm" onClick={() => setAiDialogOpen(true)}>
                        Generate AI Evaluation Prompt
                    </Button>
                )}
            </div>

            {isCompleted && (
                <>
                    <div className={styles.summary}>
                        <h3>Interview Summary</h3>
                        <div>Questions Score: {score.toFixed(1)} / {max.toFixed(1)} ({pct}%)</div>
                        {codingTasks.length > 0 && <div>Coding Tasks Score: {codingScore.toFixed(1)}</div>}
                        <div>Combined Score: {(score + codingScore).toFixed(1)}</div>
                        <div>
                            {(['CORRECT', 'PARTIAL', 'INCORRECT', 'NOT_ASKED'] as const).map(s => {
                                const count = questions.filter(q => q.answerStatus === s).length
                                if (!count) return null
                                return <span key={s} style={{ marginRight: 'var(--space-sm)' }}>{s.replace('_', ' ')}: {count}</span>
                            })}
                        </div>
                    </div>

                    <div>
                        <h3>Feedback</h3>
                        <TextArea
                            value={feedback}
                            onChange={e => setFeedback(e.target.value)}
                            placeholder="Enter feedback, recommendations or evaluation notes..."
                        />
                        <Button variant="primary" size="sm" disabled={!!saving} onClick={() => save('feedback')}>
                            Save Feedback
                        </Button>
                    </div>
                </>
            )}

            <DynamicFormDialog
                open={aiDialogOpen}
                title="AI Evaluation Prompt"
                onClose={() => setAiDialogOpen(false)}
                onConfirm={() => setAiDialogOpen(false)}
                confirmLabel="Close"
            >
                <TextArea aria-label="Evaluation prompt" rows={18} readOnly value={buildAiPrompt()}/>
            </DynamicFormDialog>
        </div>
    )
}
