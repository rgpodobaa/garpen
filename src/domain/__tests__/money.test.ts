import { describe, expect, it } from 'vitest';
import {
  formatCentsForInput,
  formatMoney,
  parseMoneyExpression,
  parseMoneyOrZero,
  parseMoneyToken,
} from '../money';

describe('parseMoneyToken', () => {
  it('parses integer Argentine values and thousands separators', () => {
    expect(parseMoneyToken('4500')).toBe(450000);
    expect(parseMoneyToken('12.500')).toBe(1250000);
    expect(parseMoneyToken('1.250.000')).toBe(125000000);
    expect(parseMoneyToken('$ 12.500')).toBe(1250000);
  });

  it('parses decimal values with comma or dot', () => {
    expect(parseMoneyToken('12.500,50')).toBe(1250050);
    expect(parseMoneyToken('12500,5')).toBe(1250050);
    expect(parseMoneyToken('1250.5')).toBe(125050);
    expect(parseMoneyToken('1250.50')).toBe(125050);
    expect(parseMoneyToken('0,99')).toBe(99);
  });

  it('rejects invalid tokens', () => {
    expect(parseMoneyToken('')).toBeNull();
    expect(parseMoneyToken('-100')).toBeNull();
    expect(parseMoneyToken('abc')).toBeNull();
    expect(parseMoneyToken('12,,50')).toBeNull();
    expect(parseMoneyToken('12.34.56')).toBeNull();
    expect(parseMoneyToken('100,123')).toBeNull();
  });
});

describe('parseMoneyExpression', () => {
  it('supports inline addition expressions', () => {
    expect(parseMoneyExpression('4500+1800')).toBe(630000);
    expect(parseMoneyExpression('40000 + 24000')).toBe(6400000);
    expect(parseMoneyExpression('12.500,50 + 3.200 + 300,50')).toBe(1600100);
  });

  it('rejects zero, empty, or malformed expressions', () => {
    expect(parseMoneyExpression('')).toBeNull();
    expect(parseMoneyExpression('0')).toBeNull();
    expect(parseMoneyExpression('100+')).toBeNull();
    expect(parseMoneyExpression('+100')).toBeNull();
    expect(parseMoneyExpression('100++200')).toBeNull();
  });
});

describe('parseMoneyOrZero', () => {
  it('treats empty string as zero', () => {
    expect(parseMoneyOrZero('')).toBe(0);
    expect(parseMoneyOrZero('0')).toBe(0);
    expect(parseMoneyOrZero('1500+500')).toBe(200000);
  });
});

describe('formatMoney', () => {
  it('hides ,00 by default and shows cents when non-zero', () => {
    expect(formatMoney(1250000)).toBe('$ 12.500');
    expect(formatMoney(1250050)).toBe('$ 12.500,50');
    expect(formatMoney(1250005)).toBe('$ 12.500,05');
    expect(formatMoney(1250000, 'US$')).toBe('US$ 12.500');
  });

  it('supports alwaysShowCents, signed, and roundToInteger', () => {
    expect(formatMoney(1250000, '$', { alwaysShowCents: true })).toBe('$ 12.500,00');
    expect(formatMoney(1250000, '$', { signed: true })).toBe('+ $ 12.500');
    expect(formatMoney(-1250050, '$', { signed: true })).toBe('- $ 12.500,50');
    expect(formatMoney(1250060, '$', { roundToInteger: true })).toBe('$ 12.501');
    expect(formatMoney(1250040, '$', { roundToInteger: true })).toBe('$ 12.500');
  });
});

describe('formatCentsForInput', () => {
  it('formats cleanly for editable inputs', () => {
    expect(formatCentsForInput(0)).toBe('');
    expect(formatCentsForInput(450000)).toBe('4500');
    expect(formatCentsForInput(450050)).toBe('4500,50');
  });
});
