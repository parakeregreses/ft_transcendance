import { NextResponse } from 'next/server';
import { register } from '@/lib/metrics';
import { logToElk } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const metrics = await register.metrics();
  logToElk('INFO', 'Request received on /api/metrics', {route: '/api/metrics', method: 'GET'});
  return new NextResponse(metrics, {
    status: 200,
    headers: { 'Content-Type': register.contentType },
  });
}