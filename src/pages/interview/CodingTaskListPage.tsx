import { InterviewList } from './InterviewList'
import { TextField } from '../../components/fields/TextField'
import { TextArea } from '../../components/fields/TextArea'
import { type CodingTask, codingTasksApi } from '../../api/interview'

const COLUMNS = [
    { key: 'name', header: 'Name', sortable: true },
    { key: 'initialCode', header: 'Initial Code', sortable: false },
    { key: 'exampleCode', header: 'Example Code', sortable: false },
    { key: 'questions', header: 'Questions', sortable: false },
]

function empty(): Partial<CodingTask> {
    return { name: '', initialCode: '', exampleCode: '', exampleCodeDetails: '', questions: '' }
}

const fields = [
  ['initialCode', 'Initial Code'], ['exampleCode', 'Example Code'],
  ['exampleCodeDetails', 'Example Code Details'], ['questions', 'Questions'],
] as const

export function CodingTaskListPage() {
  return <InterviewList<CodingTask> resource="coding-tasks" title="Coding Tasks" item="Coding Task"
    columns={COLUMNS} initial={empty()} api={codingTasksApi}>
    {(draft, change) => <>
      <TextField label="Name" value={draft.name ?? ''} onChange={e => change({ name: e.target.value })} />
      {fields.map(([key, label]) => <TextArea key={key} label={label}
        value={draft[key] ?? ''} onChange={e => change({ [key]: e.target.value })} />)}
    </>}
  </InterviewList>
}
