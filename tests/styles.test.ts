import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles.css', 'utf8');

function luminance(hex: string): number {
  return [1, 3, 5].reduce((total, at, i) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return total + linear * [0.2126, 0.7152, 0.0722][i]!;
  }, 0);
}

const all = (name: string) =>
  [...css.matchAll(new RegExp(`--rmi-${name}: (#\\w{6})`, 'g'))].map((match) => match[1]!);

describe('box border', () => {
  it('has 3:1 against the background in every theme', () => {
    const borders = all('box-border');
    const backgrounds = all('bg');
    expect(borders).toHaveLength(3);
    borders.forEach((border, i) => {
      const [light, dark] = [luminance(border), luminance(backgrounds[i]!)].sort((a, b) => b - a);
      expect((light! + 0.05) / (dark! + 0.05)).toBeGreaterThanOrEqual(3);
    });
  });
});
