import type { ImageSourcePropType } from 'react-native';

const SUPERMARKET_IMAGES: Record<string, ImageSourcePropType> = {
  aeon: require('@/assets/aeon.jpg'),
  'jaya grocer': require('@/assets/jayagrocer.png'),
  jayagrocer: require('@/assets/jayagrocer.png'),
  lotus: require('@/assets/lotus.png'),
  "lotus's": require('@/assets/lotus.png'),
  lotuss: require('@/assets/lotus.png'),
  'midas mart': require('@/assets/midasmart.png'),
  'pandan midas mart': require('@/assets/midasmart.png'),
  'pandan midas': require('@/assets/midasmart.png'),
  mydin: require('@/assets/mydin.png'),
};

export function getSupermarketImage(supermarketName: string | null | undefined): ImageSourcePropType | null {
  const normalizedName = supermarketName?.trim().toLowerCase();
  if (!normalizedName) return null;
  if (normalizedName.includes('aeon')) return SUPERMARKET_IMAGES.aeon;
  if (normalizedName.includes('jaya') && normalizedName.includes('grocer')) {
    return SUPERMARKET_IMAGES['jaya grocer'];
  }
  if (normalizedName.includes('lotus')) return SUPERMARKET_IMAGES["lotus's"];
  if (normalizedName.includes('midas')) return SUPERMARKET_IMAGES['midas mart'];
  if (normalizedName.includes('mydin')) return SUPERMARKET_IMAGES.mydin;
  return null;
}
