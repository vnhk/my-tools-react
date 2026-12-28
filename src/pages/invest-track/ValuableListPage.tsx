import { AssetList } from './components/AssetList'
import { type Valuable, valuableApi } from '../../api/investments'
import { FaLaptop } from 'react-icons/fa'
import { FaShield } from 'react-icons/fa6'

export function ValuableListPage() {
  const renderIcon = (item: Valuable) => {
    switch (item.valuableType) {
      case "Gold":
        return <FaShield />;
      case "Electronics":
        return <FaLaptop />;
      default:
        return <FaShield />;
    }
  };

  const renderSubtitle = (item: Valuable) => {
    return (
      <span>
        {item.valuableType}
        {item.description && <br />}
        {item.description}
      </span>
    );
  };

  return <AssetList<Valuable> api={valuableApi} entity="Valuable" route="valuable" sort="valuableType" initial={{}}
    addTitle="New Item" addSubtitle="Description" typeOf={row => row.valuableType} title={row => row.name || row.valuableType}
    icon={renderIcon} subtitle={renderSubtitle} />
}
