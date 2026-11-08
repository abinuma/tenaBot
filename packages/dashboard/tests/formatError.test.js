import { describe, expect, it } from 'vitest';
import { formatErrorMessage, isTechnicalMessage } from '../src/utils/formatError.js';

describe('formatError utility', () => {
  it('converts unreachable database error with DATABASE_URL to a user-friendly message', () => {
    const raw = 'The database server is unreachable. Check the network, DATABASE_URL, and database availability.';
    expect(formatErrorMessage(raw)).toBe('The service is temporarily unavailable. Please try again in a few moments.');
    expect(isTechnicalMessage(raw)).toBe(true);
  });

  it('maps known error codes to friendly messages', () => {
    expect(formatErrorMessage({ code: 'DATABASE_UNAVAILABLE' }))
      .toBe('The system is temporarily unable to reach the database. Please try again in a few moments.');

    expect(formatErrorMessage({ code: 'DATABASE_AUTHENTICATION_FAILED' }))
      .toBe('The service is temporarily unavailable due to a configuration issue. Please contact support.');

    expect(formatErrorMessage({ code: 'DATABASE_TIMEOUT' }))
      .toBe('The operation timed out while communicating with the database. Please try again.');

    expect(formatErrorMessage({ code: 'INTERNAL_ERROR' }))
      .toBe('A temporary service problem occurred. Please try again shortly.');
  });

  it('maps 5xx status codes cleanly even if no code or message is given', () => {
    expect(formatErrorMessage({ status: 500 }))
      .toBe('A temporary service problem occurred. Please try again shortly.');

    expect(formatErrorMessage({ status: 502 }))
      .toBe('The server is temporarily unavailable. Please try again shortly.');

    expect(formatErrorMessage({ status: 503 }))
      .toBe('The service is temporarily unavailable. Please try again in a few moments.');
  });

  it('filters out technical errors such as Prisma, ECONNREFUSED, and foreign key constraints', () => {
    expect(formatErrorMessage('PrismaClientKnownRequestError: P2002'))
      .toBe('The service is temporarily unavailable. Please try again in a few moments.');

    expect(formatErrorMessage('connect ECONNREFUSED 127.0.0.1:5432'))
      .toBe('Unable to reach the server. Please check your network connection and try again.');

    expect(formatErrorMessage('Operation violates a foreign key constraint.'))
      .toBe('A temporary service problem occurred. Please try again shortly.');
  });

  it('preserves clean human-readable validation and business messages', () => {
    expect(formatErrorMessage('A staff account with this email already exists.'))
      .toBe('A staff account with this email already exists.');

    expect(formatErrorMessage('Add a label in at least one active language.'))
      .toBe('Add a label in at least one active language.');

    expect(formatErrorMessage('Please enter a valid email address.'))
      .toBe('Please enter a valid email address.');
  });

  it('returns empty string when input is falsy', () => {
    expect(formatErrorMessage(null)).toBe('');
    expect(formatErrorMessage(undefined)).toBe('');
    expect(formatErrorMessage('')).toBe('');
  });
});
