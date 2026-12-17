import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth'

export interface UserSession {
  id: number
  username: string
  role: 'USER' | 'MODERATOR' | 'ADMIN'
}

export const getSession = cache(async (): Promise<UserSession | null> => {
  const cookieStore = await cookies()
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value
  if (!token) return null

  const payload = await verifyToken(token)
  if (!payload) return null

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, username: true, role: true },
  })

  return user ?? null
})