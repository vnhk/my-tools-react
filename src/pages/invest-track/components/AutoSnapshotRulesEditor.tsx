import type { AutoSnapshotRules, Wallet } from '../../../api/investments'
import { TextField } from '../../../components/fields/TextField'
import styles from './AutoSnapshotRulesEditor.module.css'

type RuleKey = 'autoSnapshotPortfolioValueRule' | 'autoSnapshotEarningsRule' | 'autoSnapshotDepositRule' | 'autoSnapshotWithdrawalRule' | 'autoSnapshotNotesRule'

const RULES: { key: RuleKey; field: keyof AutoSnapshotRules; label: string; placeholder: string; description: string }[] = [
  { key: 'autoSnapshotPortfolioValueRule', field: 'portfolioValue', label: 'Portfolio Value', placeholder: '${prevPortfolioValue} + ${earnings} + ${deposit} - ${withdrawal}', description: 'Blank uses previous portfolio value + current earnings + current deposit - current withdrawal.' },
  { key: 'autoSnapshotEarningsRule', field: 'earnings', label: 'Earnings', placeholder: '${prevPortfolioValue}*0.046', description: 'Blank sets earnings to 0.' },
  { key: 'autoSnapshotDepositRule', field: 'deposit', label: 'Deposit', placeholder: '100 or ${prevPortfolioValue}*1%', description: 'Blank sets deposit to 0.' },
  { key: 'autoSnapshotWithdrawalRule', field: 'withdrawal', label: 'Withdrawal', placeholder: '0', description: 'Blank sets withdrawal to 0.' },
  { key: 'autoSnapshotNotesRule', field: 'notes', label: 'Notes', placeholder: 'Automatic monthly snapshot', description: 'Blank leaves notes empty.' },
]

interface AutoSnapshotRulesEditorProps {
  values: Partial<Wallet>
  errors?: Record<string, string>
  onChange: (key: RuleKey, value: string) => void
}

export function toAutoSnapshotRules(values: Partial<Wallet>): AutoSnapshotRules {
  return {
    enabled: values.enableAutoSnapshot === true,
    startDate: values.autoSnapshotStartDate,
    dayOfMonth: values.autoSnapshotDayOfMonth,
    endDate: values.autoSnapshotEndDate,
    portfolioValue: values.autoSnapshotPortfolioValueRule,
    earnings: values.autoSnapshotEarningsRule,
    deposit: values.autoSnapshotDepositRule,
    withdrawal: values.autoSnapshotWithdrawalRule,
    notes: values.autoSnapshotNotesRule,
  }
}

export function autoSnapshotRulesFingerprint(values: Partial<Wallet>): string {
  return JSON.stringify(toAutoSnapshotRules(values))
}

export function AutoSnapshotRulesEditor({ values, errors = {}, onChange }: AutoSnapshotRulesEditorProps) {
  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <h3>Automatic Snapshot Rules</h3>
        <details className={styles.help}>
          <summary aria-label="Automatic snapshot rule help">?</summary>
          <div className={styles.helpContent}>
            <p>Enter a fixed number or an arithmetic formula using +, -, *, /, parentheses, and variables.</p>
            <p>Variables starting with <code>prev</code> read the previous snapshot. Other variables read this snapshot.</p>
            <p>Examples: <code>100</code> sets a fixed value; <code>{'${prevPortfolioValue}*0.046'}</code> calculates earnings; <code>{'${prevPortfolioValue} + ${deposit} + ${earnings}'}</code> is resolved in dependency order.</p>
            <p>Percent suffixes are supported, for example <code>4.6%</code>. Blank numeric rules use their default values.</p>
          </div>
        </details>
      </div>
      <p className={styles.description}>Each rule sets the value recorded in the next snapshot. Leave a numeric rule blank to use its default.</p>
      <p className={styles.validationGuidance}>Click Validate before saving. Saving is enabled after the backend confirms these rules can be calculated.</p>
      <div className={styles.ruleTable}>
        {RULES.map((rule) => (
          <div className={styles.ruleRow} key={rule.key}>
            <div className={styles.ruleLabel}>
              <span>{rule.label}</span>
              <small>{rule.description}</small>
            </div>
            <TextField
              aria-label={`${rule.label} rule`}
              value={values[rule.key] ?? ''}
              placeholder={rule.placeholder}
              error={errors[rule.field]}
              onChange={(event) => onChange(rule.key, event.target.value)}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
