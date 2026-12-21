import { cookies } from 'next/headers';

export const ADMIN_COOKIE_NAME = 'land_intel_admin';

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || 'admin123';
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return token === 'authenticated';
}
