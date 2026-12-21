import { NextRequest, NextResponse } from 'next/server';
import { USER_COOKIE_NAME } from '@/lib/auth';

export function proxy(request: NextRequest) {
  const token = request.cookies.get(USER_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set(
      'next',
      request.nextUrl.pathname + request.nextUrl.search
    );
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/search/:path*', '/parcel/:path*'],
};
