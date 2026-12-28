import { AssetList } from './components/AssetList'
import { type RealEstate, realEstateApi } from '../../api/investments'
import { FaBuilding, FaHome, FaWarehouse } from 'react-icons/fa'

export function RealEstateListPage() {
  const renderIcon = (item: RealEstate) => {
    switch (item.realEstateType) {
      case "Apartment":
        return <FaBuilding />;
      case "House":
        return <FaHome />;
      case "Garage":
        return <FaWarehouse />;
      default:
        return <FaBuilding />;
    }
  };

  const renderSubtitle = (item: RealEstate) => {
    return (
      <span>
        {item.realEstateType}
        {item.address && <> • {item.address}</>}
        {item.description && <br />}
        {item.description}
      </span>
    );
  };

  return <AssetList<RealEstate> api={realEstateApi} entity="RealEstate" label="Property" route="real-estate" sort="name" initial={{ name: '' }}
    addSubtitle="Add property" typeOf={row => row.realEstateType} title={row => row.name}
    icon={renderIcon} subtitle={renderSubtitle} />
}
