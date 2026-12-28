import { InterviewList } from './InterviewList'
import { TextField } from '../../components/fields/TextField'
import { type QuestionConfig, questionConfigsApi } from '../../api/interview'
import styles from './QuestionListPage.module.css'

const levels = [1, 2, 3, 4, 5] as const
const fields = levels.map(level => ({
  key: ('difficulty' + level + 'Percent') as keyof QuestionConfig, header: 'L' + level + ' %',
}))
const numbers = [...fields, { key: 'codingTasksAmount' as const, header: 'Coding Tasks' }]
const columns = [{ key: 'name', header: 'Name', sortable: true }, ...numbers]

function empty(): Partial<QuestionConfig> {
    return { name: '', difficulty1Percent: 0, difficulty2Percent: 0, difficulty3Percent: 0, difficulty4Percent: 0, difficulty5Percent: 0, codingTasksAmount: 0 }
}

function percentageWarning(draft: Partial<QuestionConfig>) {
  const sum = fields.reduce((total, { key }) => total + Number(draft[key] ?? 0), 0)
  return sum === 100 ? undefined : 'Percentages must sum to 100% (currently ' + sum + '%)'
}

export function QuestionConfigListPage() {
  return <InterviewList<QuestionConfig> resource="question-configs" title="Question Configs"
    item="Config" filterEntity="QuestionConfig" columns={columns} api={questionConfigsApi}
    initial={empty()} warning={percentageWarning}>
    {(draft, change) => <>
      <TextField label="Name" value={draft.name ?? ''} onChange={e => change({ name: e.target.value })} />
      <div className={styles.numbers}>
        {numbers.map(({ key, header }) => <TextField key={key} type="number"
          label={header === 'Coding Tasks' ? 'Coding Tasks Amount' : header.replace('L', 'Level ')}
          value={String(draft[key] ?? 0)} onChange={e => change({ [key]: Number(e.target.value) })} />)}
      </div>
      <span className={styles.hint}>Percentages must sum to 100%</span>
    </>}
  </InterviewList>
}
