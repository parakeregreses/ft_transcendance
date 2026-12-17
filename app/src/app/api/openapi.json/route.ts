import { NextResponse } from 'next/server';
import { openapiSpec } from '@/lib/openapi';

/**
 * @brief returns openapi specification document
 * @return openapi specification json
 */
export async function GET() {
  return NextResponse.json(openapiSpec, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'application/json',
    },
  });
}
