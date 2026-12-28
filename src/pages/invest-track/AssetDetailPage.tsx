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
import {
  valuableApi,
  vehicleApi,
  realEstateApi,
  type AssetSnapshot,
  type Valuable,
  type Vehicle,
  type RealEstate,
} from "../../api/investments";
import styles from "./WalletDetailPage.module.css";
import { DynamicForm } from "../../components/ui/DynamicForm";

type AssetType = "Valuable" | "Vehicle" | "RealEstate";

interface AssetDetailPageProps {
  assetType: AssetType;
}

const SNAPSHOT_COLUMNS: Column<AssetSnapshot>[] = [
  { key: "snapshotDate", header: "Date", sortable: true },
  {
    key: "assetValue",
    header: "Asset Value",
    sortable: true,
    render: (row) => (
      <span className={styles.value}>
        {Number(row.assetValue).toFixed(2)} PLN
      </span>
    ),
  },
  { key: "notes", header: "Notes" },
];

export function AssetDetailPage({assetType}: AssetDetailPageProps) {
  const {id} = useParams()
  return id ? <AssetDetails key={assetType + id} id={id} assetType={assetType}/> : null
}

function AssetDetails({id, assetType}: AssetDetailPageProps & {id: string}) {
  const {showSuccess, showError} = useNotification()
  const navigate = useNavigate()
  const api = {Valuable: valuableApi, Vehicle: vehicleApi, RealEstate: realEstateApi}[assetType]
  const {item: asset, metrics, history} = useValuation<Valuable | Vehicle | RealEstate, AssetSnapshot>(id, api)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [assetDialogOpen, setAssetDialogOpen] = useState(false);
  const [editAssetItem, setEditAssetItem] = useState<Record<string, unknown>>({});

  const handleAssetSave = async () => {
    const errors = validateFields(assetType, editAssetItem, "edit");
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    try {
      await api.update(id, editAssetItem)
      showSuccess("Saved");
      setAssetDialogOpen(false);
      history.reload()
    } catch {
      showError(`Failed to save ${assetType}`);
    }
  };

  const getAssetName = (): string => {
    if (!asset) return assetType;
    if (assetType === "Valuable") {
      const v = asset as Valuable;
      return v.name || v.valuableType || "Valuable";
    }
    if (assetType === "Vehicle") {
      const v = asset as Vehicle;
      return `${v.brand || ""} ${v.model || ""}`.trim() || "Vehicle";
    }
    if (assetType === "RealEstate") {
      const r = asset as RealEstate;
      return r.name || "Real Estate";
    }
    return assetType;
  };

  const getAssetSubtitle = (): string => {
    if (!asset) return "";
    if (assetType === "Valuable") {
      const v = asset as Valuable;
      return [v.valuableType, v.description].filter(Boolean).join(" • ");
    }
    if (assetType === "Vehicle") {
      const v = asset as Vehicle;
      return [v.vehicleType, v.productionYear, v.description].filter(Boolean).join(" • ");
    }
    if (assetType === "RealEstate") {
      const r = asset as RealEstate;
      return [r.realEstateType, r.address, r.description].filter(Boolean).join(" • ");
    }
    return "";
  };

  const deleteAsset = async () => {
    if (!id) return;
    await api.delete(id);
    showSuccess(`${getAssetName()} deleted!`);
    navigate("/invest-track/assets");
  };

  const basePath =
    assetType === "Valuable"
      ? "valuable"
      : assetType === "Vehicle"
      ? "vehicle"
      : "real-estate";

  const tabs = [
    { path: "/invest-track/assets", label: "← Assets" },
    {
      path: `/invest-track/${basePath}/${id}`,
      label: getAssetName(),
    },
  ];

  const currentValue = (metrics.currentValue ?? asset?.currentValue) as number | undefined;
  const initialValue = (metrics.initialValue ?? asset?.initialValue) as number | undefined;
  const returnRate = (metrics.returnRate ?? asset?.returnRate) as number | undefined;
  const totalGain = (metrics.totalGain ??
    (currentValue != null && initialValue != null ? currentValue - initialValue : null)) as
    | number
    | null;

  return (
    <div className={styles.page}>
      <TabNav tabs={tabs} />

      {asset && <ValuationSummary name={getAssetName()} description={getAssetSubtitle()} onDelete={deleteAsset}
        onEdit={() => {
          setFormErrors({})
          setEditAssetItem({...asset})
          setAssetDialogOpen(true)
        }}>
        <Metric label="Current Value" value={currentValue} currency="PLN"/>
        <Metric label="Initial Value" value={initialValue} currency="PLN"/>
        <Metric label="Total Gain / Loss" value={totalGain} currency="PLN" signed/>
        <Metric label="Return Rate" currency="%" value={returnRate} signed/>
      </ValuationSummary>}

      <SnapshotTable {...history} tableId={`${assetType.toLowerCase()}-snapshots-${id}`}
        api={api} columns={SNAPSHOT_COLUMNS} defaults={() => ({assetValue: 0, notes: ''})}
        fields={[{key: 'assetValue', label: 'Asset Value (PLN)'}]}/>

      <DynamicFormDialog
        open={assetDialogOpen}
        title={`Edit ${assetType}`}
        onClose={() => setAssetDialogOpen(false)}
        onConfirm={handleAssetSave}
      >
        <DynamicForm
          entityName={assetType}
          mode="edit"
          values={editAssetItem}
          onChange={(field, value) =>
            setEditAssetItem((s) => ({ ...s, [field]: value }))
          }
          errors={formErrors}
        />
      </DynamicFormDialog>
    </div>
  );
}
