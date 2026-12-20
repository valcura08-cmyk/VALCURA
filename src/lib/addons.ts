export interface CatalogAddon {
  id: string;
  name: string;
  shortTag: string;
  description: string;
  volume: string;
  category: string;
  standardPrice: number;
  fullPrice: number;
  image: string;
  maxQuantity: number;
}

export const CATALOG_ADDONS: CatalogAddon[] = [
  {
    id: 'addon-travel-atomizer',
    name: '2 ML Pocket Travel Atomizer',
    shortTag: 'Bestseller Add-On',
    description:
      'Refillable glass pocket spray pre-filled with Cacao Citrine 20% EDP for effortless daytime touch-ups.',
    volume: '2 ML Vial',
    category: 'Atelier Add-On',
    standardPrice: 149,
    fullPrice: 99,
    image: '/products/cacao-citrine-4-v3.jpg',
    maxQuantity: 5,
  },
  {
    id: 'addon-gift-box',
    name: 'Signature Gift Box & Ribbon',
    shortTag: 'Ready for Gifting',
    description:
      'Rigid textured cream presentation box finished with champagne satin ribbon and sealed protective wrap.',
    volume: 'Gift Wrap',
    category: 'Atelier Add-On',
    standardPrice: 149,
    fullPrice: 79,
    image: '/products/cacao-citrine-2-v3.jpg',
    maxQuantity: 5,
  },
];

export const ADDON_ID_MAP = new Map<string, CatalogAddon>(
  CATALOG_ADDONS.map((addon) => [addon.id, addon])
);

export function getAddonById(productId: string): CatalogAddon | undefined {
  return ADDON_ID_MAP.get(productId);
}

export function isAddonProductId(productId: string): boolean {
  return ADDON_ID_MAP.has(productId);
}
