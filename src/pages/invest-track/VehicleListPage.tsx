import { AssetList } from './components/AssetList'
import { type Vehicle, vehicleApi } from '../../api/investments'
import { FaBiking, FaCar, FaCarAlt, FaMotorcycle } from 'react-icons/fa'

export function VehicleListPage() {
  const renderIcon = (item: Vehicle) => {
    switch (item.vehicleType) {
      case "Car":
        return <FaCar />;
      case "Bike":
        return <FaBiking />;
      case "Motorcycle":
      case "Motocycle":
        return <FaMotorcycle />;
      default:
        return <FaCarAlt />;
    }
  };

  const renderSubtitle = (item: Vehicle) => {
    return (
      <span>
        {item.vehicleType} • {item.productionYear}
        {item.description && <br />}
        {item.description}
      </span>
    );
  };

  return <AssetList<Vehicle> api={vehicleApi} entity="Vehicle" route="vehicle" sort="brand" initial={{}}
    addSubtitle="Add vehicle" typeOf={row => row.vehicleType} title={row => row.brand + ' ' + row.model}
    icon={renderIcon} subtitle={renderSubtitle} />
}
