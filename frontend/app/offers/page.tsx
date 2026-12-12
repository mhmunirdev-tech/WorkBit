import { OffersPage } from "../../components/offers";
import { AdsPlacements } from "../../components/ads/ads-placements";

export default function OffersRoute() {
  return <OffersPage sponsoredAds={<AdsPlacements />} />;
}
