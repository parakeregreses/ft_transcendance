import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { generateApiKey } from '@/lib/publicApi';
import { sanitizeText, containsProhibitedContent } from '@/lib/validation';

const MAX_KEYS_PER_USER = 10;

/**
 * @brief lists all API keys for current authenticated user
 * @param request incoming NextRequest
 * @return json response with keys array
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const keys = await prisma.apiKey.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        key: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    return NextResponse.json({ keys }, { status: 200 });
  } catch (error) {
    console.error('[API /api/keys GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve API keys' },
      { status: 500 }
    );
  }
}

/**
 * @brief generates a new API key for the current user
 * @param request incoming NextRequest with key name
 * @return json response with created API key
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Invalid JSON payload' },
        { status: 400 }
      );
    }

    const rawName = typeof body.name === 'string' ? body.name : '';
    const cleanName = sanitizeText(rawName, 60);

    if (!cleanName || cleanName.length < 2) {
      return NextResponse.json(
        { error: 'API key name is required (2-60 characters)' },
        { status: 400 }
      );
    }

    if (containsProhibitedContent(cleanName).hasProhibited) {
      return NextResponse.json(
        { error: 'API key name contains prohibited language' },
        { status: 400 }
      );
    }

    const existingCount = await prisma.apiKey.count({
      where: { userId: session.userId },
    });

    if (existingCount >= MAX_KEYS_PER_USER) {
      return NextResponse.json(
        { error: `Maximum limit of ${MAX_KEYS_PER_USER} API keys reached. Revoke an unused key first.` },
        { status: 400 }
      );
    }

    const newKeyString = generateApiKey();

    const apiKey = await prisma.apiKey.create({
      data: {
        name: cleanName,
        key: newKeyString,
        userId: session.userId,
      },
      select: {
        id: true,
        name: true,
        key: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    return NextResponse.json(
      {
        message: 'API key generated successfully',
        apiKey,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[API /api/keys POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to generate API key' },
      { status: 500 }
    );
  }
}

