import { validateFields } from '../../api/entityConfig'
import type { Column } from '../../components/table/DataTable'
import { Metric, ValuationSummary } from './components/ValuationSummary'
import { SnapshotTable } from './components/SnapshotTable'
import { useValuation } from './hooks/useValuation'
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DynamicFormDialog } from "../../components/ui/DynamicFormDialog";
import { TabNav } from "../../components/layout/TabNav";
import { useNotification } from "../../components/ui/Notification";
import { walletsApi, Wallet, WalletSnapshot, AutoSnapshotValidation } from "../../api/investments";
import styles from "./WalletDetailPage.module.css";
import { DynamicForm } from "../../components/ui/DynamicForm";
import { Button } from "../../components/ui/Button";
import { AutoSnapshotRulesEditor, autoSnapshotRulesFingerprint, toAutoSnapshotRules } from "./components/AutoSnapshotRulesEditor";

const SNAPSHOT_COLUMNS: Column<WalletSnapshot>[] = [
  { key: "snapshotDate", header: "Date", sortable: true },
  {
    key: "portfolioValue",
    header: "Portfolio Value",
    sortable: true,
    render: (row) => (
      <span className={styles.value}>
        {Number(row.portfolioValue).toFixed(2)}
      </span>
    ),
  },
  {
    key: "monthlyDeposit",
    header: "Deposit",
    sortable: true,
    render: (row) => Number(row.monthlyDeposit).toFixed(2),
  },
  {
    key: "monthlyWithdrawal",
    header: "Withdrawal",
    sortable: true,
    render: (row) => Number(row.monthlyWithdrawal).toFixed(2),
  },
  {
    key: "monthlyEarnings",
    header: "Earnings",
    sortable: true,
    render: (row) => {
      const v = Number(row.monthlyEarnings);
      return (
        <span className={v >= 0 ? styles.positive : styles.negative}>
          {v >= 0 ? "+" : ""}
          {v.toFixed(2)}
        </span>
      );
    },
  },
  {
    key: "notes",
    header: "Notes",
    render: (row) => row.id === "__automatic_snapshot_preview__"
      ? <span>Future snapshot{row.notes ? ` — ${row.notes}` : ""}</span>
      : row.notes,
  },
];

export function WalletDetailPage() {
  const {walletId} = useParams()
  return walletId ? <WalletDetails key={walletId} walletId={walletId}/> : null
}

function WalletDetails({walletId}: {walletId: string}) {
  const {showSuccess, showError} = useNotification()
  const navigate = useNavigate()
  const {item: wallet, metrics, preview, history} = useValuation(walletId, walletsApi)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [walletDialogOpen, setWalletDialogOpen] = useState(false)
  const [editWalletItem, setEditWalletItem] = useState<Partial<Wallet>>({})
  const [autoSnapshotValidation, setAutoSnapshotValidation] = useState<{
    fingerprint: string;
    result: AutoSnapshotValidation;
  } | null>(null);
  const [validatingAutoSnapshot, setValidatingAutoSnapshot] = useState(false);

  const currentAutoSnapshotFingerprint = autoSnapshotRulesFingerprint(editWalletItem);
  const autoSnapshotValidationIsCurrent = autoSnapshotValidation?.fingerprint === currentAutoSnapshotFingerprint;
  const requiresAutoSnapshotValidation = editWalletItem.enableAutoSnapshot === true || [
    editWalletItem.autoSnapshotPortfolioValueRule,
    editWalletItem.autoSnapshotEarningsRule,
    editWalletItem.autoSnapshotDepositRule,
    editWalletItem.autoSnapshotWithdrawalRule,
    editWalletItem.autoSnapshotNotesRule,
  ].some((rule) => Boolean(rule?.trim()));

  const handleWalletSave = async () => {
    const errors = validateFields("Wallet", editWalletItem, "edit");
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    if (requiresAutoSnapshotValidation && (!autoSnapshotValidationIsCurrent || !autoSnapshotValidation?.result.valid)) {
      showError("Validate the current automatic snapshot rules before saving.");
      return;
    }
    try {
      if (editWalletItem.id) {
        await walletsApi.update(editWalletItem.id, editWalletItem);
      }
      showSuccess("Saved");
      setWalletDialogOpen(false);
      setAutoSnapshotValidation(null);
      history.reload()
    } catch {
      showError("Failed to save wallet");
    }
  };

  const handleAutoSnapshotValidate = async () => {
    if (!walletId) return;
    const valuesToValidate = { ...editWalletItem };
    const fingerprint = autoSnapshotRulesFingerprint(valuesToValidate);
    setValidatingAutoSnapshot(true);
    setAutoSnapshotValidation(null);
    try {
      const response = await walletsApi.validateAutoSnapshot(walletId, toAutoSnapshotRules(valuesToValidate));
      setAutoSnapshotValidation({ fingerprint, result: response.data });
      setFormErrors(response.data.errors);
      if (!response.data.valid) showError("Some automatic snapshot rules could not be calculated.");
    } catch {
      showError("Automatic snapshot validation failed.");
    } finally {
      setValidatingAutoSnapshot(false);
    }
  };

  const updateAutoSnapshotValue = (key: string, value: unknown) => {
    setEditWalletItem((current) => ({ ...current, [key]: value }));
    setAutoSnapshotValidation(null);
    setFormErrors({});
  };

  const tabs = [
    { path: "/invest-track/assets", label: "← Wallets" },
    {
      path: `/invest-track/wallets/${walletId}`,
      label: wallet?.name ?? "Wallet",
    },
  ];

  const deleteWallet = async (id: string) => {
    await walletsApi.delete(id);
    showSuccess(`Wallet ${wallet?.name} deleted!`);
    navigate(`/invest-track/assets`);
  };

  return (
    <div className={styles.page}>
      <TabNav tabs={tabs} />

      {wallet && <ValuationSummary name={wallet.name} description={wallet.description}
        onDelete={() => deleteWallet(wallet.id)}
        onEdit={() => {
          setFormErrors({})
          setAutoSnapshotValidation(null)
          setEditWalletItem(wallet)
          setWalletDialogOpen(true)
        }}>
        <Metric label="Current Value" value={wallet.currentValue} currency={wallet.currency ?? 'PLN'}/>
        <Metric label="Total Deposits" value={wallet.totalDeposits} currency={wallet.currency ?? 'PLN'}/>
        <Metric label="Total Earnings" value={wallet.totalEarnings} currency={wallet.currency ?? 'PLN'} highlight/>
        <Metric label="Return Rate" currency="%" value={wallet.returnRate} highlight/>
        {metrics.twr != null && <Metric label="TWR" currency="%" value={metrics.twr} highlight/>}
        {metrics.cagr != null && <Metric label="CAGR" currency="%" value={metrics.cagr} highlight/>}
      </ValuationSummary>}

      <SnapshotTable {...history} tableId={`wallet-snapshots-${walletId}`}
        api={walletsApi} columns={SNAPSHOT_COLUMNS} currency={wallet?.currency ?? 'PLN'}
        pinnedRows={preview ? [{...preview, id: '__automatic_snapshot_preview__', walletId}] : []}
        defaults={latest => ({
          portfolioValue: latest?.portfolioValue ?? 0, monthlyDeposit: 0, monthlyWithdrawal: 0, monthlyEarnings: 0, notes: '',
        })}
        fields={[
          {key: 'portfolioValue', label: 'Portfolio Value', hint: 'Use +, -, * or / to calculate a value when you leave this field.'},
          {key: 'monthlyDeposit', label: 'Monthly Deposit'},
          {key: 'monthlyWithdrawal', label: 'Monthly Withdrawal'},
          {key: 'monthlyEarnings', label: 'Monthly Earnings'},
        ]}/>
      <DynamicFormDialog
        open={walletDialogOpen}
        title={"Edit Wallet"}
        onClose={() => setWalletDialogOpen(false)}
        onConfirm={handleWalletSave}
        leftAdditionalButton={requiresAutoSnapshotValidation ? (
          <div className={styles.autoSnapshotValidationActions}>
            <Button onClick={handleAutoSnapshotValidate} disabled={validatingAutoSnapshot}>
              {validatingAutoSnapshot ? "Validating..." : "Validate"}
            </Button>
            {autoSnapshotValidationIsCurrent && autoSnapshotValidation?.result.valid && (
              <span className={styles.autoSnapshotValidationSuccess} role="status">Validation successful</span>
            )}
          </div>
        ) : undefined}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setWalletDialogOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={handleWalletSave}
              disabled={requiresAutoSnapshotValidation && (!autoSnapshotValidationIsCurrent || !autoSnapshotValidation?.result.valid)}
            >Save</Button>
          </>
        )}
      >
        <DynamicForm
          entityName="Wallet"
          mode={"edit"}
          values={editWalletItem}
          onChange={(field, value) =>
            updateAutoSnapshotValue(field, value)
          }
          errors={formErrors}
        />
        <AutoSnapshotRulesEditor
          values={editWalletItem}
          errors={autoSnapshotValidationIsCurrent ? autoSnapshotValidation?.result.errors : {}}
          onChange={(key, value) => updateAutoSnapshotValue(key, value)}
        />
      </DynamicFormDialog>
    </div>
  );
}
