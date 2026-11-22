import {useState} from 'react'
import {FaBus, FaTrain, FaTaxi, FaShoppingCart, FaUtensils, FaGasPump, FaBriefcase, FaBook} from 'react-icons/fa'
import {QuickAddBudgetEntry} from './QuickAddBudgetEntry'
import {Button} from '../../components/ui/Button'
import styles from './BudgetMobileQuickAdd.module.css'

const presets = [
  {label: 'Food - Cash', category: 'Food', name: 'Food', payment: 'Cash', icon: FaUtensils},
  {label: 'Food - Card', category: 'Food', name: 'Food', payment: 'Card', icon: FaUtensils},
  {label: 'Shopping - Cash', category: 'Shopping', name: 'Shopping', payment: 'Cash', icon: FaShoppingCart},
  {label: 'Shopping - Card', category: 'Shopping', name: 'Shopping', payment: 'Card', icon: FaShoppingCart},
  {label: 'Train Ticket - Card', category: 'Public Transportation', name: 'Train Ticket', payment: 'Card', icon: FaTrain},
  {label: 'Taxi - Card', category: 'Public Transportation', name: 'Taxi', payment: 'Card', icon: FaTaxi},
  {label: 'Bus Ticket - Card', category: 'Public Transportation', name: 'Bus Ticket', payment: 'Card', icon: FaBus},
  {label: 'Gas - Cash', category: 'Car', name: 'Gas', payment: 'Cash', icon: FaGasPump},
  {label: 'Gas - Card', category: 'Car', name: 'Gas', payment: 'Card', icon: FaGasPump},
  {label: 'Tutoring', category: 'Work', name: 'Korki', payment: 'Cash', type: 'Income', icon: FaBook},
  {label: 'My Salary', category: 'Work', name: 'Salary', payment: 'Transfer', type: 'Income', icon: FaBriefcase},
  {label: 'Spanish Lesson', category: 'Learning', name: 'Spanish', payment: 'Transfer', value: 10, currency: 'EUR', icon: FaBook},
]

export function BudgetMobileQuickAdd() {
  const [selected, setSelected] = useState<typeof presets[number] | null>(null)
  return <section className={styles.panel}>
    <h2>Quick budget entry</h2>
    <p>Choose a preset, enter the amount, and save.</p>
    <div className={styles.grid}>
      {presets.map(preset => <Button key={preset.label} className={styles.preset}
        icon={<preset.icon aria-hidden="true"/>} onClick={() => setSelected(preset)}>
        {preset.label}
      </Button>)}
    </div>
    {selected && <QuickAddBudgetEntry key={selected.label}
      categoryV={selected.category} nameV={selected.name} typeV={selected.type ?? 'Expense'}
      paymentMethodV={selected.payment} valueV={selected.value ?? 0} currencyV={selected.currency ?? 'PLN'}
      onClose={() => setSelected(null)} onFinish={() => setSelected(null)}/>}
  </section>
}
