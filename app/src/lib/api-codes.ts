import { NextResponse } from 'next/server';

export const API_MESSAGES = {
  INVALID_BODY: 'Invalid request body, JSON expected',
  INVALID_EMAIL: 'Invalid email address',
  UNAUTHORIZED: 'Authentication required',
  FORBIDDEN: 'Access denied',
  NOT_FOUND: 'Resource not found',
  SERVER_ERROR: 'Internal server error',
} as const;

export type ApiCode = keyof typeof API_MESSAGES;

// pour les ERREURS uniquement
export function apiError(code: ApiCode, status: number) {
  return NextResponse.json({ code, error: API_MESSAGES[code] }, { status });
}