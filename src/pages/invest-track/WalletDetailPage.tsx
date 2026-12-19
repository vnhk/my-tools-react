import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { DataTable } from "../../components/table/DataTable";
import { DynamicFormDialog } from "../../components/ui/DynamicFormDialog";
import { TextField } from "../../components/fields/TextField";
import { TabNav } from "../../components/layout/TabNav";
import { useTableState } from "../../hooks/useTableState";
import { useTableActions } from "../../hooks/useTableActions";
import { useNotification } from "../../components/ui/Notification";
import { walletsApi, Wallet, WalletSnapshot, AutoSnapshotValidation, WalletAutoSnapshotPreview } from "../../api/investments";
import type { Column } from "../../components/table/DataTable";
import styles from "./WalletDetailPage.module.css";
import { DynamicForm, validateFields } from "../../components/ui/DynamicForm";
import { Button } from "../../components/ui/Button";
import { ExpressionNumberField } from "./components/ExpressionNumberField";
import { AutoSnapshotRulesEditor, autoSnapshotRulesFingerprint, toAutoSnapshotRules } from "./components/AutoSnapshotRulesEditor";
import { evaluateSnapshotExpression } from "./snapshotExpressions";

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

const EMPTY_SNAPSHOT: Partial<WalletSnapshot> = {
  snapshotDate: new Date().toISOString().slice(0, 10),
  portfolioValue: 0,
  monthlyDeposit: 0,
  monthlyWithdrawal: 0,
  monthlyEarnings: 0,
  notes: "",
};

const EMPTY_WALLET: Partial<Wallet> = {};

export function WalletDetailPage() {
  const { walletId } = useParams<{ walletId: string }>();
  const { showSuccess, showError } = useNotification();
  const table = useTableState(
    { sortBy: "snapshotDate", sortDir: "desc" },
    `wallet-snapshots-${walletId}`
  );

  const navigate = useNavigate();

  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [snapshots, setSnapshots] = useState<WalletSnapshot[]>([]);
  const [autoSnapshotPreview, setAutoSnapshotPreview] = useState<WalletAutoSnapshotPreview | null>(null);
  const [metrics, setMetrics] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [snapshotsDialogOpen, setSnapshotDialogOpen] = useState(false);
  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const [editSnapshotItem, setEditSnapshotItem] = useState<
    Partial<WalletSnapshot>
  >(EMPTY_SNAPSHOT);
  const [editWalletItem, setEditWalletItem] = useState<Partial<Wallet>>(
    EMPTY_WALLET
  );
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

  const load = () => {
    if (!walletId) return;
    walletsApi
      .getById(walletId)
      .then((res) => {
        setWallet(res.data);
      })
      .catch(() => {});
    walletsApi.getAutoSnapshotPreview(walletId)
      .then((res) => setAutoSnapshotPreview(res.data ?? null))
      .catch(() => setAutoSnapshotPreview(null));
    walletsApi
      .getMetrics(walletId)
      .then((res) => setMetrics(res.data))
      .catch(() => {});
    loadSnapshots();
  };

  useEffect(() => {
    load();
  }, [walletId]);

  const loadSnapshots = () => {
    if (!walletId) return;
    setLoading(true);
    walletsApi
      .getSnapshots(walletId)
      .then((res) => setSnapshots(res.data))
      .finally(() => setLoading(false));
  };

  const sortedSnapshots = [...snapshots].sort((a, b) => {
    const cmp = a.snapshotDate.localeCompare(b.snapshotDate);
    return table.sortDir === "desc" ? -cmp : cmp;
  });

  const chartData = [...snapshots]
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate))
    .map((s) => ({
      date: s.snapshotDate,
      portfolioValue: Number(s.portfolioValue),
      monthlyDeposit: Number(s.monthlyDeposit),
      monthlyWithdrawal: Number(s.monthlyWithdrawal),
      monthlyEarnings: Number(s.monthlyEarnings),
    }));

  const pinnedPreviewRow: WalletSnapshot[] = autoSnapshotPreview && walletId ? [{
    id: "__automatic_snapshot_preview__",
    walletId,
    snapshotDate: autoSnapshotPreview.snapshotDate,
    portfolioValue: autoSnapshotPreview.portfolioValue,
    monthlyDeposit: autoSnapshotPreview.monthlyDeposit,
    monthlyWithdrawal: autoSnapshotPreview.monthlyWithdrawal,
    monthlyEarnings: autoSnapshotPreview.monthlyEarnings,
    notes: autoSnapshotPreview.notes,
  }] : [];

  const openSnapshotEdit = (item: Partial<WalletSnapshot>) => {
    if (!item.id) {
      const latest = [...snapshots].sort((a, b) => b.snapshotDate.localeCompare(a.snapshotDate))[0];
      setEditSnapshotItem({ ...item, portfolioValue: latest?.portfolioValue ?? 0 });
    } else {
      setEditSnapshotItem(item);
    }
    setSnapshotDialogOpen(true);
  };

  const actions = useTableActions<WalletSnapshot>({
    onDelete: async (selected) => {
      for (const s of selected)
        await walletsApi.deleteSnapshot(walletId!, s.id);
    },
    onEdit: openSnapshotEdit,
    onRefresh: loadSnapshots,
  });

  const handleSnapshotSave = async () => {
    if (!walletId) return;
    try {
      const normalizedSnapshot = {
        ...editSnapshotItem,
        portfolioValue: evaluateSnapshotExpression(String(editSnapshotItem.portfolioValue ?? 0)),
        monthlyDeposit: evaluateSnapshotExpression(String(editSnapshotItem.monthlyDeposit ?? 0)),
        monthlyWithdrawal: evaluateSnapshotExpression(String(editSnapshotItem.monthlyWithdrawal ?? 0)),
        monthlyEarnings: evaluateSnapshotExpression(String(editSnapshotItem.monthlyEarnings ?? 0)),
      };
      if (editSnapshotItem.id) {
        await walletsApi.updateSnapshot(
          walletId,
          editSnapshotItem.id,
          normalizedSnapshot
        );
      } else {
        await walletsApi.createSnapshot(walletId, normalizedSnapshot);
      }
      showSuccess("Saved");
      setSnapshotDialogOpen(false);
      loadSnapshots();
      walletsApi.getAutoSnapshotPreview(walletId).then((res) => setAutoSnapshotPreview(res.data ?? null)).catch(() => setAutoSnapshotPreview(null));
      walletsApi
        .getMetrics(walletId)
        .then((res) => setMetrics(res.data))
        .catch(() => {});
    } catch {
      showError("Failed to save snapshot");
    }
  };

  const handleWalletSave = async () => {
    const errors = validateFields("Wallet", editWalletItem as Record<string, unknown>);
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
      load();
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

  const fmtNum = (v: unknown) => (v != null ? Number(v).toFixed(2) : "—");
  const fmtPct = (v: unknown) => (v != null ? `${Number(v).toFixed(2)}%` : "—");

  return (
    <div className={styles.page}>
      <TabNav tabs={tabs} />

      {wallet && (
        <div className={styles.kpiRow}>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Name</span>
            <span className={styles.kpiValue}>
              {wallet.name} <hr /> {wallet.description}
            </span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Current Value</span>
            <span className={styles.kpiValue}>
              {fmtNum(wallet.currentValue)} <hr /> {wallet.currency}
            </span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Total Deposits</span>
            <span className={styles.kpiValue}>
              {fmtNum(wallet.totalDeposits)} <hr /> {wallet.currency}
            </span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Total Earnings</span>
            <span
              className={[
                styles.kpiValue,
                Number(wallet.totalEarnings) >= 0
                  ? styles.positive
                  : styles.negative,
              ].join(" ")}
            >
              {fmtNum(wallet.totalEarnings)} <hr /> {wallet.currency}
            </span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Return Rate</span>
            <span
              className={[
                styles.kpiValue,
                Number(wallet.returnRate) >= 0
                  ? styles.positive
                  : styles.negative,
              ].join(" ")}
            >
              {fmtPct(wallet.returnRate)}
            </span>
          </div>
          {metrics.twr != null && (
            <div className={styles.kpi}>
              <span className={styles.kpiLabel}>TWR</span>
              <span
                className={[
                  styles.kpiValue,
                  Number(metrics.twr) >= 0 ? styles.positive : styles.negative,
                ].join(" ")}
              >
                {fmtPct(metrics.twr)}
              </span>
            </div>
          )}
          {metrics.cagr != null && (
            <div className={styles.kpi}>
              <span className={styles.kpiLabel}>CAGR</span>
              <span
                className={[
                  styles.kpiValue,
                  Number(metrics.cagr) >= 0 ? styles.positive : styles.negative,
                ].join(" ")}
              >
                {fmtPct(metrics.cagr)}
              </span>
            </div>
          )}

          {wallet && (
            <div className={styles.kpi}>
              <span
                className={styles.kpiLabel}
                style={{ display: "flex", gap: 10 }}
              >
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEditWalletItem(wallet);
                    setWalletDialogOpen(true);
                  }}
                >
                  Edit
                </Button>

                <Button
                  variant="danger"
                  onClick={() => {
                    if (confirm("Are you sure you want to delete?")) {
                      deleteWallet(wallet.id);
                    }
                  }}
                >
                  Delete
                </Button>
              </span>
            </div>
          )}
        </div>
      )}

      {chartData.length > 0 && (
        <div className={styles.chartSection}>
          <div className={styles.chartTitle}>Portfolio Value History</div>
          <ResponsiveContainer width="100%" height={260} minWidth={0}>
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 15, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="walletBalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.06)"
              />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "#888" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) =>
                  v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
                }
                tick={{ fontSize: 11, fill: "#888" }}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0];
                  return (
                    <div className={styles.tooltip}>
                      <div className={styles.tooltipLabel}>{label}</div>
                      <div
                        style={{
                          color: "#a5b4fc",
                          fontWeight: 600,
                          fontSize: 12,
                        }}
                      >
                        Portfolio Value: {Number(item.value).toFixed(2)}{" "}
                        {wallet?.currency ?? "PLN"}
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="portfolioValue"
                name="Portfolio Value"
                stroke="#6366f1"
                fill="url(#walletBalGrad)"
                strokeWidth={2}
                dot={{ r: 3, fill: "#6366f1" }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <DataTable
        tableId={`wallet-snapshots-${walletId ?? 'unknown'}`}
        columns={SNAPSHOT_COLUMNS}
        rows={sortedSnapshots}
        pinnedRows={pinnedPreviewRow}
        rowKey={(r) => r.id}
        loading={loading}
        page={table.page}
        pageSize={table.pageSize}
        totalElements={snapshots.length}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sortBy={table.sortBy}
        sortDir={table.sortDir}
        onSort={table.toggleSort}
        actions={actions}
        onRowClick={openSnapshotEdit}
        onAdd={() => openSnapshotEdit({ ...EMPTY_SNAPSHOT })}
        addLabel="Add Snapshot"
      />

      <DynamicFormDialog
        open={snapshotsDialogOpen}
        title={editSnapshotItem?.id ? "Edit Snapshot" : "New Snapshot"}
        onClose={() => setSnapshotDialogOpen(false)}
        onConfirm={handleSnapshotSave}
        width="560px"
      >
        <div className={styles.form}>
          <TextField
            label="Snapshot Date"
            type="date"
            value={editSnapshotItem.snapshotDate ?? ""}
            onChange={(e) =>
              setEditSnapshotItem((s) => ({
                ...s,
                snapshotDate: e.target.value,
              }))
            }
          />
          <ExpressionNumberField
            label="Portfolio Value"
            value={editSnapshotItem.portfolioValue ?? 0}
            hint="You can enter a calculation using +, -, *, or /; the result is applied when you leave this field."
            onChange={(v) =>
              setEditSnapshotItem((s) => ({
                ...s,
                portfolioValue: v as number,
              }))
            }
          />
          <ExpressionNumberField
            label="Monthly Deposit"
            value={editSnapshotItem.monthlyDeposit ?? 0}
            onChange={(v) =>
              setEditSnapshotItem((s) => ({
                ...s,
                monthlyDeposit: v as number,
              }))
            }
          />
          <ExpressionNumberField
            label="Monthly Withdrawal"
            value={editSnapshotItem.monthlyWithdrawal ?? 0}
            onChange={(v) =>
              setEditSnapshotItem((s) => ({
                ...s,
                monthlyWithdrawal: v as number,
              }))
            }
          />
          <ExpressionNumberField
            label="Monthly Earnings"
            value={editSnapshotItem.monthlyEarnings ?? 0}
            onChange={(v) =>
              setEditSnapshotItem((s) => ({
                ...s,
                monthlyEarnings: v as number,
              }))
            }
          />
          <TextField
            label="Notes"
            value={editSnapshotItem.notes ?? ""}
            onChange={(e) =>
              setEditSnapshotItem((s) => ({ ...s, notes: e.target.value }))
            }
          />
        </div>
      </DynamicFormDialog>
      <DynamicFormDialog
        open={walletDialogOpen}
        title={"Edit Wallet"}
        onClose={() => setWalletDialogOpen(false)}
        onConfirm={handleWalletSave}
        leftAdditionalButton={requiresAutoSnapshotValidation ? (
          <div className={styles.autoSnapshotValidationActions}>
            <Button variant="secondary" onClick={handleAutoSnapshotValidate} disabled={validatingAutoSnapshot}>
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
        width="min(90vw, 720px)"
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
