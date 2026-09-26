import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, parsePagination } from '../../src/utils/pagination.js';

describe('parsePagination', () => {
  it('applies defaults for missing values', () => {
    expect(parsePagination()).toEqual({ page: DEFAULT_PAGE, limit: DEFAULT_LIMIT, skip: 0, take: DEFAULT_LIMIT });
  });

  it('calculates skip and take for valid values', () => {
    expect(parsePagination({ page: '3', limit: '10' })).toEqual({ page: 3, limit: 10, skip: 20, take: 10 });
  });

  it('uses defaults for invalid and non-positive values', () => {
    expect(parsePagination({ page: '-2', limit: 'nope' })).toEqual({ page: 1, limit: DEFAULT_LIMIT, skip: 0, take: DEFAULT_LIMIT });
  });

  it('caps the requested limit', () => {
    expect(parsePagination({ page: '2', limit: '500' })).toEqual({ page: 2, limit: MAX_LIMIT, skip: MAX_LIMIT, take: MAX_LIMIT });
  });
});
