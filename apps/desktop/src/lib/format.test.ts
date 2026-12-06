import { describe, expect, it } from 'vitest';

import { formatQuantity, slugify, truncateMiddle } from './format';

describe('slugify', () => {
  it('removes accents and builds a kebab-case slug', () => {
    expect(slugify('Café Especial 500 g')).toBe('cafe-especial-500-g');
  });

  it('trims extra separators', () => {
    expect(slugify('  --Varejão & Cia--  ')).toBe('varejao-cia');
  });
});

describe('truncateMiddle', () => {
  it('keeps short values untouched', () => {
    expect(truncateMiddle('abc', 10)).toBe('abc');
  });

  it('keeps both ends of long values', () => {
    expect(truncateMiddle('0123456789abcdef', 9)).toBe('0123…cdef');
  });
});

describe('formatQuantity', () => {
  it('uses the brazilian number format', () => {
    expect(formatQuantity(1234)).toBe('1.234');
  });
});
