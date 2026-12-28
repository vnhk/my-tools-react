import client from "./client";
import { createCrudApi, type Page } from "./crud";

export interface RealEstate {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  realEstateType: string;
  currentValue: number;
  initialValue: number;
  returnRate: number;
  initialDate?: string | null;
  latestDate?: string | null;
  createdDate: string | null;
  modificationDate: string | null;
}

export interface Valuable {
  id: string;
  name?: string;
  description: string | null;
  valuableType: string;
  currentValue: number;
  initialValue: number;
  returnRate: number;
  initialDate?: string | null;
  latestDate?: string | null;
  createdDate: string | null;
  modificationDate: string | null;
}

export interface Vehicle {
  id: string;
  brand: string;
  model: string;
  description: string | null;
  vehicleType: string;
  productionYear: number;
  currentValue: number;
  initialValue: number;
  returnRate: number;
  initialDate?: string | null;
  latestDate?: string | null;
  createdDate: string | null;
  modificationDate: string | null;
}

export interface Wallet {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  riskLevel: string;
  walletType: string;
  compareWithSP500: boolean | null;
  enableAutoSnapshot?: boolean;
  autoSnapshotStartDate?: string | null;
  autoSnapshotDayOfMonth?: number | null;
  autoSnapshotEndDate?: string | null;
  autoSnapshotRatePercent?: number | null;
  autoSnapshotPortfolioValueRule?: string | null;
  autoSnapshotEarningsRule?: string | null;
  autoSnapshotDepositRule?: string | null;
  autoSnapshotWithdrawalRule?: string | null;
  autoSnapshotNotesRule?: string | null;
  createdDate: string | null;
  modificationDate: string | null;
  currentValue: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalEarnings: number;
  returnRate: number;
}

export interface AutoSnapshotRules {
  enabled?: boolean;
  startDate?: string | null;
  dayOfMonth?: number | null;
  endDate?: string | null;
  portfolioValue?: string | null;
  earnings?: string | null;
  deposit?: string | null;
  withdrawal?: string | null;
  notes?: string | null;
}

export interface AutoSnapshotValidation {
  valid: boolean;
  errors: Record<string, string>;
  calculatedValues: Partial<Record<'portfolioValue' | 'earnings' | 'deposit' | 'withdrawal', number>>;
  notes: string;
}

export interface WalletAutoSnapshotPreview {
  snapshotDate: string;
  portfolioValue: number;
  monthlyDeposit: number;
  monthlyWithdrawal: number;
  monthlyEarnings: number;
  notes: string;
}

export interface WalletSnapshot {
  id: string;
  walletId: string;
  snapshotDate: string;
  portfolioValue: number;
  monthlyDeposit: number;
  monthlyWithdrawal: number;
  monthlyEarnings: number;
  notes: string | null;
}

export interface AssetSnapshot {
  id: string;
  assetId: string;
  snapshotDate: string;
  assetValue: number;
  notes: string | null;
}

export interface BudgetEntry {
  id: string;
  name: string;
  category: string | null;
  currency: string;
  value: number;
  entryDate: string | null;
  paymentMethod: string | null;
  entryType: string | null;
  notes: string | null;
  tags: string | null;
  isRecurring: boolean | null;
  modificationDate: string | null;
}

export interface BudgetEntryAttachment {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  createdAt: string;
}

export interface BudgetAttachmentSummary {
  attachments: BudgetEntryAttachment[];
  totalSizeBytes: number;
  maximumEntrySizeBytes: number;
  maximumAttachmentCount: number;
}

export interface BudgetAttachmentLimits {
  maximumEntrySizeBytes: number;
  maximumAttachmentCount: number;
}

function createBudgetEntryFormData(data: Partial<BudgetEntry>, files: File[]): FormData {
  const formData = new FormData();
  formData.append('entry', new Blob([JSON.stringify(data)], { type: 'application/json' }));
  files.forEach(file => formData.append('files', file, file.name));
  return formData;
}

export interface MoneyFlow {
  bankFlow: number;
  cashFlow: number;
  fromDate: string;
  toDate: string;
}

export interface AlertConfig {
  id: string;
  price: number;
  operator: string;
  amountOfNotifications: number;
  checkIntervalMinutes: number;
  anotherNotificationEachPercentage: number;
  previouslyNotifiedDate: string | null;
  previouslyNotifiedPrice: number | null;
}

export interface StockAlert {
  id: string;
  name: string;
  symbol: string;
  exchange: string;
  emails: string[];
  config: AlertConfig | null;
}

export interface InvestmentRecommendation {
  id: string;
  symbol: string;
  strategy: string;
  changeInPercentMorning: number | null;
  changeInPercentEvening: number | null;
  date: string;
  recommendationType: string;
  recommendationResult: string;
  modificationDate: string | null;
}

function assetApi<T, Snapshot = AssetSnapshot>(path: string) {
  const snapshots = (id: string) => path + "/" + id + "/snapshots";
  return {
    ...createCrudApi<T>(path),
    getSnapshots: (id: string) => client.get<Snapshot[]>(snapshots(id)),
    getMetrics: (id: string) => client.get<Record<string, unknown>>(path + "/" + id + "/metrics"),
    createSnapshot: (id: string, data: Partial<Snapshot>) => client.post<Snapshot>(snapshots(id), data),
    updateSnapshot: (id: string, snapshotId: string, data: Partial<Snapshot>) =>
      client.put<Snapshot>(snapshots(id) + "/" + snapshotId, data),
    deleteSnapshot: (id: string, snapshotId: string) => client.delete(snapshots(id) + "/" + snapshotId),
  };
}

export type ValuationApi<T, S> = ReturnType<typeof assetApi<T, S>>

export const walletsApi = {
  ...assetApi<Wallet, WalletSnapshot>("/invest-track/wallets"),
  validateAutoSnapshot: (id: string, rules: AutoSnapshotRules) =>
    client.post<AutoSnapshotValidation>(`/invest-track/wallets/${id}/auto-snapshot/validate`, rules),

  getAutoSnapshotPreview: (id: string) =>
    client.get<WalletAutoSnapshotPreview>(`/invest-track/wallets/${id}/auto-snapshot/preview`),
};

export const budgetEntriesApi = {
  getAll: (params?: Record<string, unknown>, signal?: AbortSignal) =>
    client.get<Page<BudgetEntry>>("/invest-track/budget-entries", { params, signal }),

  getCategories: () =>
    client.get<string[]>("/invest-track/budget-entries/categories"),

  getMoneyFlow: (params?: Record<string, unknown>) =>
    client.get<MoneyFlow>("/invest-track/budget-entries/money-flow", {
      params,
    }),

  create: (data: Partial<BudgetEntry>) =>
    client.post<BudgetEntry>("/invest-track/budget-entries", data),

  createWithAttachments: (data: Partial<BudgetEntry>, files: File[]) =>
    client.post<BudgetEntry>("/invest-track/budget-entries", createBudgetEntryFormData(data, files)),

  update: (id: string, data: Partial<BudgetEntry>) =>
    client.put<BudgetEntry>(`/invest-track/budget-entries/${id}`, data),

  updateWithAttachments: (id: string, data: Partial<BudgetEntry>, files: File[]) =>
    client.put<BudgetEntry>(`/invest-track/budget-entries/${id}`, createBudgetEntryFormData(data, files)),

  delete: (id: string) => client.delete(`/invest-track/budget-entries/${id}`),

  scanReceipt: (base64Image: string, entryDate: string) =>
    client.post<BudgetEntry[]>("/invest-track/budget-entries/scan-receipt", {
      base64Image,
      entryDate,
    }),

  getAttachments: (entryId: string) =>
    client.get<BudgetAttachmentSummary>(`/invest-track/budget-entries/${entryId}/attachments`),

  getAttachmentLimits: () =>
    client.get<BudgetAttachmentLimits>('/invest-track/budget-entries/attachment-limits'),

  addAttachments: (entryId: string, files: File[]) => {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file, file.name));
    return client.post<BudgetAttachmentSummary>(`/invest-track/budget-entries/${entryId}/attachments`, formData);
  },

  getAttachmentContent: (entryId: string, attachmentId: string) =>
    client.get<Blob>(`/invest-track/budget-entries/${entryId}/attachments/${attachmentId}`, { responseType: 'blob' }),

  deleteAttachment: (entryId: string, attachmentId: string) =>
    client.delete(`/invest-track/budget-entries/${entryId}/attachments/${attachmentId}`),
};

export const realEstateApi = assetApi<RealEstate>("/invest-track/real-estate");
export const vehicleApi = assetApi<Vehicle>("/invest-track/vehicle");
export const valuableApi = assetApi<Valuable>("/invest-track/valuable");

type AlertInput = Partial<StockAlert> & {
  price?: number;
  operator?: string;
  amountOfNotifications?: number;
  checkIntervalMinutes?: number;
  anotherNotificationEachPercentage?: number;
};

export const stockAlertsApi = createCrudApi<StockAlert, AlertInput, AlertInput>("/invest-track/stock-alerts");
export const recommendationsApi = createCrudApi<InvestmentRecommendation>("/invest-track/recommendations");

export interface DashboardKpi {
  investBalance: number;
  investNetDeposits: number;
  investReturn: number;
  investReturnPct: number;
  investTwr: number;
  investCagr: number;
  savingsBalance: number;
  savingsNetDeposits?: number;
  savingsGrowth: number;
  savingsReturnPct?: number;
  savingsTwr?: number;
  savingsCagr?: number;
  savingsMonthsSpan?: number;
  netWorth: number;
  avgMonthlyDeposit: number;
  investMonthsSpan: number;
}

export interface TimeSeriesPoint {
  date: string;
  balance: number;
  cumDeposit: number;
  sp500?: number | null;
  wig20?: number | null;
  nasdaq?: number | null;
  dji?: number | null;
  fixedDeposit3_5?: number | null;
}

export interface AllocationEntry {
  name: string;
  type: string;
  valuePln: number;
}

export interface BudgetPoint {
  month: string;
  income: number;
  expense: number;
}

export interface WalletTimeSeriesEntry {
  walletId: string;
  walletName: string;
  isInvestment: boolean;
  returnRate: number;
  series: TimeSeriesPoint[];
}

export interface DashboardData {
  kpi: DashboardKpi;
  investTimeSeries: TimeSeriesPoint[];
  netWorthTimeSeries: TimeSeriesPoint[];
  ppkTimeSeries: TimeSeriesPoint[];
  investFundTimeSeries: TimeSeriesPoint[];
  allocation: AllocationEntry[];
  heatmap: Record<string, number>;
  budget: BudgetPoint[];
  walletSeries: WalletTimeSeriesEntry[];
}

export const investDashboardApi = {
  get: () => client.get<DashboardData>("/invest-track/dashboard"),
};

export interface StockDto {
  symbol: string;
  date: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  transactions: number | null;
}

export interface StockReportDto {
  bestToInvest: StockDto[];
  goodToInvest: StockDto[];
  riskyToInvest: StockDto[];
  goodInvestmentsBasedOnBestRecommendation: StockDto[];
  goodInvestmentsBasedOnGoodRecommendation: StockDto[];
  goodInvestmentsBasedOnRiskyRecommendation: StockDto[];
  badInvestmentsBasedOnBestRecommendation: StockDto[];
  badInvestmentsBasedOnGoodRecommendation: StockDto[];
  badInvestmentsBasedOnRiskyRecommendation: StockDto[];
  goodInvestmentProbabilityBasedOnBestToday: number | null;
  goodInvestmentProbabilityBasedOnGoodToday: number | null;
  goodInvestmentProbabilityBasedOnRiskyToday: number | null;
  goodInvestmentTotalProbabilityBasedOnToday: number | null;
}

export const stockReportApi = {
  getStrategies: () =>
    client.get<string[]>("/invest-track/stock-report/strategies"),

  getReport: (date: string, strategy: string) =>
    client.get<StockReportDto>("/invest-track/stock-report", {
      params: { date, strategy },
    }),

  triggerMorning: () =>
    client.post<{ message: string }>(
      "/invest-track/stock-report/trigger/morning"
    ),

  triggerEvening: () =>
    client.post<{ message: string }>(
      "/invest-track/stock-report/trigger/evening"
    ),
};

export interface BudgetEntryTreeDto {
  id: string;
  name: string;
  entryType: string | null;
  paymentMethod: string | null;
  entryDate: string | null;
  notes: string | null;
  amount: number | null;
  currency: string | null;
  isRecurring: boolean | null;
}

export interface BudgetCategoryDto {
  name: string;
  totalPln: number;
  entryType: string;
  items: BudgetEntryTreeDto[];
}

export interface BudgetMonthDto {
  key: string;
  label: string;
  totalPln: number;
  entryType: string;
  categories: BudgetCategoryDto[];
}

export const budgetTreeApi = {
  getTree: (startDate?: string, endDate?: string, signal?: AbortSignal) =>
    client.get<BudgetMonthDto[]>("/invest-track/budget-tree", {
      params: { startDate, endDate }, signal,
    }),
};

export interface ImportResultDto {
  imported: number;
  skipped: number;
  errors: string[];
}

export const dataIEApi = {
  export: () =>
    client.get<Blob>("/invest-track/data-ie/export", { responseType: "blob" }),

  import: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return client.post<ImportResultDto>("/invest-track/data-ie/import", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};
