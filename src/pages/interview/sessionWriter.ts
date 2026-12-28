import {interviewSessionsApi, type UpdateSessionRequest} from '../../api/interview'

// A completion request must follow any autosave already in flight, even if that save fails.
export function sessionWriter(id: string) {
    let tail = Promise.resolve()
    return (payload: UpdateSessionRequest) => {
        const request = tail.then(() => interviewSessionsApi.update(id, payload))
        tail = request.then(() => {}, () => {})
        return request
    }
}
