import { EntityList } from '../../components/table/EntityList'
import { buildColumnsFromConfig } from '../../components/table/configColumns'
import { type InterviewQuestion, interviewQuestionsApi } from '../../api/interview'
import styles from './QuestionListPage.module.css'

export function QuestionListPage() {
  return <div className={styles.page}>
    <h2>Interview Questions</h2>
    <EntityList tableId="interview-questions-list" entity="Question" label="Questions"
      api={interviewQuestionsApi} path="/interview/questions" initial={{ name: '' }}
      columns={buildColumnsFromConfig<InterviewQuestion>('Question')} queryMode="localSearch" />
  </div>
}
