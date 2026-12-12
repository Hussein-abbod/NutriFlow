import { describe, expect, it } from 'vitest';
import { gradientTopColor, parseHex, parseRgb, toHex, visibleColor } from './statusBarColor';

const topHex = (image: string) => {
  const color = gradientTopColor(image);
  return color ? toHex(color) : null;
};

const PAGE = { red: 248, green: 249, blue: 255, alpha: 1 }; // light --color-background
const layer = (backgroundColor: string, backgroundImage = 'none') => ({
  backgroundColor,
  backgroundImage,
});
const TRANSPARENT = layer('rgba(0, 0, 0, 0)');

describe('status bar colour', () => {
  it('reads computed rgb() values and token hex values', () => {
    expect(parseRgb('rgb(0, 109, 54)')).toEqual({ red: 0, green: 109, blue: 54, alpha: 1 });
    expect(parseRgb('rgba(0, 0, 0, 0.5)')?.alpha).toBe(0.5);
    expect(parseRgb('transparent')).toBeNull();
    expect(parseHex(' #f8f9ff')).toEqual(PAGE);
    expect(parseHex('#fff')).toEqual({ red: 255, green: 255, blue: 255, alpha: 1 });
    expect(parseHex('green')).toBeNull();
  });

  it('takes the top colour of a gradient', () => {
    const splash = 'linear-gradient(rgb(0, 94, 45), rgb(0, 109, 54))';
    expect(topHex(splash)).toBe('#005e2d');
    const fromBottom = 'linear-gradient(to top, rgb(255, 255, 255) 75%, rgb(1, 2, 3))';
    expect(topHex(fromBottom)).toBe('#010203');
    expect(gradientTopColor('none')).toBeNull();
  });

  it('uses the first opaque layer under transparent ones', () => {
    const color = visibleColor(
      [TRANSPARENT, layer('rgb(15, 61, 38)'), layer('rgb(0, 0, 0)')],
      PAGE,
    );
    expect(toHex(color)).toBe('#0f3d26'); // the green login band, not the page below it
  });

  it('prefers a gradient over the plain colour of the same layer', () => {
    const color = visibleColor(
      [
        layer(
          'rgba(0, 0, 0, 0)',
          'linear-gradient(to right bottom, rgb(13, 71, 161), rgb(21, 101, 192))',
        ),
      ],
      PAGE,
    );
    expect(toHex(color)).toBe('#0d47a1');
  });

  it('blends see-through layers over what is below them', () => {
    const color = visibleColor([layer('rgba(0, 0, 0, 0.5)'), layer('rgb(255, 255, 255)')], PAGE);
    expect(toHex(color)).toBe('#808080');
  });

  it('falls back to the page background when nothing is painted', () => {
    expect(toHex(visibleColor([TRANSPARENT], PAGE))).toBe('#f8f9ff');
    expect(toHex(visibleColor([], PAGE))).toBe('#f8f9ff');
  });
});
