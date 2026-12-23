import client from "./client";
import type { Page } from "./crud";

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

export const walletsApi = {
  getAll: (params?: Record<string, unknown>) =>
    client.get<Page<Wallet>>("/invest-track/wallets", { params }),

  getById: (id: string) => client.get<Wallet>(`/invest-track/wallets/${id}`),

  getSnapshots: (id: string) =>
    client.get<WalletSnapshot[]>(`/invest-track/wallets/${id}/snapshots`),

  getMetrics: (id: string) =>
    client.get<Record<string, unknown>>(`/invest-track/wallets/${id}/metrics`),

  validateAutoSnapshot: (id: string, rules: AutoSnapshotRules) =>
    client.post<AutoSnapshotValidation>(`/invest-track/wallets/${id}/auto-snapshot/validate`, rules),

  getAutoSnapshotPreview: (id: string) =>
    client.get<WalletAutoSnapshotPreview>(`/invest-track/wallets/${id}/auto-snapshot/preview`),

  create: (data: Partial<Wallet>) =>
    client.post<Wallet>("/invest-track/wallets", data),

  update: (id: string, data: Partial<Wallet>) =>
    client.put<Wallet>(`/invest-track/wallets/${id}`, data),

  delete: (id: string) => client.delete(`/invest-track/wallets/${id}`),

  createSnapshot: (walletId: string, data: Partial<WalletSnapshot>) =>
    client.post<WalletSnapshot>(
      `/invest-track/wallets/${walletId}/snapshots`,
      data
    ),

  updateSnapshot: (
    walletId: string,
    snapshotId: string,
    data: Partial<WalletSnapshot>
  ) =>
    client.put<WalletSnapshot>(
      `/invest-track/wallets/${walletId}/snapshots/${snapshotId}`,
      data
    ),

  deleteSnapshot: (walletId: string, snapshotId: string) =>
    client.delete(`/invest-track/wallets/${walletId}/snapshots/${snapshotId}`),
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

export const realEstateApi = {
  getAll: (params?: Record<string, unknown>) =>
    client.get<Page<RealEstate>>("/invest-track/real-estate", { params }),

  getById: (id: string) =>
    client.get<RealEstate>(`/invest-track/real-estate/${id}`),

  getSnapshots: (id: string) =>
    client.get<AssetSnapshot[]>(`/invest-track/real-estate/${id}/snapshots`),

  getMetrics: (id: string) =>
    client.get<Record<string, unknown>>(`/invest-track/real-estate/${id}/metrics`),

  create: (data: Partial<RealEstate>) =>
    client.post<RealEstate>("/invest-track/real-estate", data),

  update: (id: string, data: Partial<RealEstate>) =>
    client.put<RealEstate>(`/invest-track/real-estate/${id}`, data),

  delete: (id: string) => client.delete(`/invest-track/real-estate/${id}`),

  createSnapshot: (id: string, data: Partial<AssetSnapshot>) =>
    client.post<AssetSnapshot>(`/invest-track/real-estate/${id}/snapshots`, data),

  updateSnapshot: (id: string, snapshotId: string, data: Partial<AssetSnapshot>) =>
    client.put<AssetSnapshot>(
      `/invest-track/real-estate/${id}/snapshots/${snapshotId}`,
      data
    ),

  deleteSnapshot: (id: string, snapshotId: string) =>
    client.delete(`/invest-track/real-estate/${id}/snapshots/${snapshotId}`),
};

export const vehicleApi = {
  getAll: (params?: Record<string, unknown>) =>
    client.get<Page<Vehicle>>("/invest-track/vehicle", { params }),

  getById: (id: string) => client.get<Vehicle>(`/invest-track/vehicle/${id}`),

  getSnapshots: (id: string) =>
    client.get<AssetSnapshot[]>(`/invest-track/vehicle/${id}/snapshots`),

  getMetrics: (id: string) =>
    client.get<Record<string, unknown>>(`/invest-track/vehicle/${id}/metrics`),

  create: (data: Partial<Vehicle>) =>
    client.post<Vehicle>("/invest-track/vehicle", data),

  update: (id: string, data: Partial<Vehicle>) =>
    client.put<Vehicle>(`/invest-track/vehicle/${id}`, data),

  delete: (id: string) => client.delete(`/invest-track/vehicle/${id}`),

  createSnapshot: (id: string, data: Partial<AssetSnapshot>) =>
    client.post<AssetSnapshot>(`/invest-track/vehicle/${id}/snapshots`, data),

  updateSnapshot: (id: string, snapshotId: string, data: Partial<AssetSnapshot>) =>
    client.put<AssetSnapshot>(
      `/invest-track/vehicle/${id}/snapshots/${snapshotId}`,
      data
    ),

  deleteSnapshot: (id: string, snapshotId: string) =>
    client.delete(`/invest-track/vehicle/${id}/snapshots/${snapshotId}`),
};

export const valuableApi = {
  getAll: (params?: Record<string, unknown>) =>
    client.get<Page<Valuable>>("/invest-track/valuable", { params }),

  getById: (id: string) => client.get<Valuable>(`/invest-track/valuable/${id}`),

  getSnapshots: (id: string) =>
    client.get<AssetSnapshot[]>(`/invest-track/valuable/${id}/snapshots`),

  getMetrics: (id: string) =>
    client.get<Record<string, unknown>>(`/invest-track/valuable/${id}/metrics`),

  create: (data: Partial<Valuable>) =>
    client.post<Valuable>("/invest-track/valuable", data),

  update: (id: string, data: Partial<Valuable>) =>
    client.put<Valuable>(`/invest-track/valuable/${id}`, data),

  delete: (id: string) => client.delete(`/invest-track/valuable/${id}`),

  createSnapshot: (id: string, data: Partial<AssetSnapshot>) =>
    client.post<AssetSnapshot>(`/invest-track/valuable/${id}/snapshots`, data),

  updateSnapshot: (id: string, snapshotId: string, data: Partial<AssetSnapshot>) =>
    client.put<AssetSnapshot>(
      `/invest-track/valuable/${id}/snapshots/${snapshotId}`,
      data
    ),

  deleteSnapshot: (id: string, snapshotId: string) =>
    client.delete(`/invest-track/valuable/${id}/snapshots/${snapshotId}`),
};

export const stockAlertsApi = {
  getAll: (params?: Record<string, unknown>) =>
    client.get<Page<StockAlert>>("/invest-track/stock-alerts", { params }),

  create: (
    data: Partial<StockAlert> & {
      price?: number;
      operator?: string;
      amountOfNotifications?: number;
      checkIntervalMinutes?: number;
      anotherNotificationEachPercentage?: number;
    }
  ) => client.post<StockAlert>("/invest-track/stock-alerts", data),

  update: (
    id: string,
    data: Partial<StockAlert> & {
      price?: number;
      operator?: string;
      amountOfNotifications?: number;
      checkIntervalMinutes?: number;
      anotherNotificationEachPercentage?: number;
    }
  ) => client.put<StockAlert>(`/invest-track/stock-alerts/${id}`, data),

  delete: (id: string) => client.delete(`/invest-track/stock-alerts/${id}`),
};

export const recommendationsApi = {
  getAll: (params?: Record<string, unknown>) =>
    client.get<Page<InvestmentRecommendation>>(
      "/invest-track/recommendations",
      { params }
    ),

  create: (data: Partial<InvestmentRecommendation>) =>
    client.post<InvestmentRecommendation>(
      "/invest-track/recommendations",
      data
    ),

  update: (id: string, data: Partial<InvestmentRecommendation>) =>
    client.put<InvestmentRecommendation>(
      `/invest-track/recommendations/${id}`,
      data
    ),

  delete: (id: string) => client.delete(`/invest-track/recommendations/${id}`),
};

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
