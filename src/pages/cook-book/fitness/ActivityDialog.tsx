import { useState } from 'react'
import { createPortal } from 'react-dom'
import { isAxiosError } from 'axios'
import { dietApi, type DietDayDto } from '../../../api/cookBook'
import { TextField } from '../../../components/fields/TextField'
import { DynamicFormDialog } from '../../../components/ui/DynamicFormDialog'
import { Button } from './ui'
import { activityPreview, validManualKcal } from './activityReview'
import s from './ActivityDialog.module.css'

type Preview = ReturnType<typeof activityPreview>
const kcal = (value: number) => value.toFixed(0) + ' kcal'

function Balance({ value }: { value: Preview }) {
  return (
    <div className={s.balance}>
      <span>+{kcal(value.credit)} credited</span>
      {value.target != null && <span>{kcal(value.target)} target</span>}
      {value.remaining != null && (
        <strong>
          {kcal(Math.abs(value.remaining))} {value.remaining < 0 ? 'over' : 'left'}
        </strong>
      )}
    </div>
  )
}

export function ActivityDialog({
  day,
  workouts,
  missing,
  close,
  saved,
  reload,
}: {
  day: DietDayDto
  workouts: number
  missing: number
  close: () => void
  saved: () => void
  reload: () => void
}) {
  const current = activityPreview(day, workouts, day.activityKcal, day.activitySource)
  const automatic = activityPreview(day, workouts, null)
  const [text, setText] = useState(String(day.activityKcal ?? Math.round(workouts)))
  const [error, fail] = useState('')
  const [stale, setStale] = useState(false)
  const valid = validManualKcal(text)
  const review = !!day.activityReviewId
  const automaticOnly = day.activityKcal == null || day.activitySource === 'Workouts'
  async function save(manual: number | null) {
    fail('')
    try {
      await dietApi.updateActivity(day, manual)
      saved()
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 409) {
        setStale(true)
        fail('Activity changed again. Refresh before choosing a total.')
      } else fail('Could not save your choice. Check your connection and try again.')
    }
  }
  return createPortal(
    <DynamicFormDialog
      open
      title={review ? 'Workout activity changed' : 'Daily activity'}
      onClose={close}
      width="min(94vw, 540px)"
    >
      <div className={s.content}>
        <div className={s.day}>
          <strong>{day.date}</strong>
          <span>{day.activityKcalPercent ?? 100}% credit</span>
        </div>
        {review && (
          <p>
            Your manual total still applies. Choose one total for the whole day to avoid counting the same
            activity twice.
          </p>
        )}
        <p>
          Base target {day.targetKcal == null ? 'not set' : kcal(day.targetKcal)} · {kcal(day.totalKcal)}{' '}
          eaten
        </p>
        <div className={automaticOnly ? s.automatic : s.choices}>
          {!automaticOnly && (
            <div className={s.option}>
              <span>{review ? 'Manual total' : 'Current total'}</span>
              <strong>{kcal(current.total)}</strong>
              <Balance value={current} />
              <Button disabled={stale} onClick={() => (review ? save(day.activityKcal) : close())}>
                {review ? 'Keep manual total' : 'Keep current'}
              </Button>
            </div>
          )}
          <div className={s.option}>
            <span>Workouts</span>
            <strong>{kcal(workouts)}</strong>
            <Balance value={automatic} />
            {!automaticOnly && (
              <Button disabled={stale} variant="primary" onClick={() => save(null)}>
                Use workouts
              </Button>
            )}
          </div>
        </div>
        {missing > 0 && (
          <p role="status">
            Missing calories in {missing} {missing === 1 ? 'workout' : 'workouts'}. The workout total only
            includes recorded calories.
          </p>
        )}
        {day.activityKcal != null && Number(text) !== Math.round(workouts) && (
          <Button variant="ghost" onClick={() => setText(String(Math.round(workouts)))}>
            Copy workout total to edit
          </Button>
        )}
        <TextField
          label="Manual daily total (kcal)"
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          value={text}
          onChange={(e) => setText(e.target.value)}
          error={!valid ? 'Enter a whole number of zero or more.' : undefined}
        />
        {valid && (
          <div className={s.preview} aria-live="polite">
            <Balance value={activityPreview(day, workouts, +text, 'Manual')} />
          </div>
        )}
        <Button
          variant={automaticOnly ? 'primary' : 'secondary'}
          disabled={!valid || stale}
          onClick={() => save(+text)}
        >
          Save manual total
        </Button>
        {error && <p role="alert">{error}</p>}
        {stale && <Button onClick={reload}>Refresh activity</Button>}
      </div>
    </DynamicFormDialog>,
    document.body,
  )
}
