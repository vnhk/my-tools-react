import {budgetEntriesApi} from '../../api/investments'

export async function deleteBudgetEntries(ids: string[], confirm: (question: string) => boolean) {
    if (!ids.length) return 0

    // Check the whole selection before the first deletion. Never download the file contents.
    let files = 0
    for (let start = 0; start < ids.length; start += 5) {
        const batch = await Promise.all(ids.slice(start, start + 5).map(id => budgetEntriesApi.getAttachments(id)))
        for (const {data} of batch) {
            if (!Array.isArray(data.attachments)) throw new Error('Missing attachment information')
            files += data.attachments.length
        }
    }

    const question = `Delete ${ids.length} selected budget ${ids.length === 1 ? 'entry' : 'entries'}?`
    const warning = files
        ? `\n\nThis will permanently delete ${files} ${files === 1 ? 'attachment' : 'attachments'}. This cannot be undone.`
        : ''
    if (!confirm(question + warning)) return 0

    for (const id of ids) await budgetEntriesApi.delete(id)
    return ids.length
}
