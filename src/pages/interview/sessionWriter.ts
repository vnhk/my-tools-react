import {interviewSessionsApi, type SessionQuestionDto, type UpdateSessionRequest} from '../../api/interview'

type Answer = Pick<SessionQuestionDto, 'id' | 'score' | 'notes'>

// Editing answers should never set the status of an interview completed in another tab.
export function interviewDraft(notes: string, questions: (Answer & {answerStatus: string})[], tasks: Answer[]) {
    const answer = (item: Answer) => ({id: item.id, score: item.score ?? 0, notes: item.notes ?? ''})
    return {
        notes,
        sessionQuestions: questions.map(q => ({...answer(q), answerStatus: q.answerStatus})),
        sessionCodingTasks: tasks.map(answer),
    }
}

export function sessionWriter(id: string) {
    let tail = Promise.resolve()
    let pending = 0
    let completed = false

    function save(payload: UpdateSessionRequest) {
        pending++
        const request = tail.then(() => interviewSessionsApi.update(id, payload))
            .then(response => {
                if (response.data.status === 'COMPLETED') completed = true
                return response
            })
            .finally(() => { pending-- })
        // A failed request must not block a queued manual save or completion.
        tail = request.then(() => {}, () => {})
        return request
    }

    async function autosave(readDraft: () => ReturnType<typeof interviewDraft>) {
        if (!pending && !completed) await save(readDraft())
    }

    return {save, autosave}
}
