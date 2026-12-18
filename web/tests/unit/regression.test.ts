import { describe, expect, it } from 'vitest';
import { regressionArgs } from '../../src/regression';

describe('regressionArgs', () => {
  it('passes -regression=N when the URL asks for it', () => {
    expect(regressionArgs('?regression=20000')).toEqual(['-regression=20000']);
  });
  it('returns no args without the parameter', () => {
    expect(regressionArgs('')).toBeUndefined();
    expect(regressionArgs('?lang=es')).toBeUndefined();
  });
  it('ignores values that are not positive integers', () => {
    expect(regressionArgs('?regression=abc')).toBeUndefined();
    expect(regressionArgs('?regression=-5')).toBeUndefined();
    expect(regressionArgs('?regression=10;rm')).toBeUndefined();
  });
});
