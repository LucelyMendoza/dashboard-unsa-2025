import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const DATA_ASSET_NAME = /^dashboard-[a-f0-9]{16}(?:-(?:subjects|teachers))?\.json$/;

export function middleware(request: NextRequest) {
  const assetName = request.nextUrl.pathname.slice('/data/'.length);
  if (!DATA_ASSET_NAME.test(assetName)) {
    return NextResponse.json({ error: 'Archivo no encontrado.' }, { status: 404 });
  }

  return NextResponse.rewrite(new URL(`/api/dashboard-data/${assetName}`, request.url));
}

export const config = {
  matcher: '/data/:path*',
};
