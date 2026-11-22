import type { RgbChannels } from './tokens';

function channelLuminance(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: RgbChannels): number {
  const [r = 0, g = 0, b = 0] = color.split(' ').map(Number);
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

/** Relación de contraste de WCAG 2.2 entre dos colores (de 1 a 21). */
export function contrastRatio(a: RgbChannels, b: RgbChannels): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (x, y) => y - x,
  ) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
