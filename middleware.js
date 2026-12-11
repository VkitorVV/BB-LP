import { NextResponse } from 'next/server';

const MITRACK_ORIGIN = 'https://mitrack.discloud.app';
const OPERATION_ID = 'l-X00kYy_4iFzgBX';
const CACHE_TTL_MS = 30_000;

let cachedTests = null;
let cachedAt = 0;

function cleanUrlKey(raw) {
  try {
    const u = new URL(raw);
    return (u.origin + u.pathname).replace(/\/+$/, '').toLowerCase();
  } catch {
    return String(raw || '').split(/[?#]/)[0].replace(/\/+$/, '').toLowerCase();
  }
}

async function getAbTests() {
  if (cachedTests && Date.now() - cachedAt < CACHE_TTL_MS) return cachedTests;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 350);

  try {
    const res = await fetch(
      `${MITRACK_ORIGIN}/api/mt/c?op=${encodeURIComponent(OPERATION_ID)}&id=${encodeURIComponent(OPERATION_ID)}`,
      { signal: controller.signal, cache: 'no-store' },
    );

    if (!res.ok) return cachedTests || [];

    const data = await res.json();
    cachedTests = Array.isArray(data?.ab_tests) ? data.ab_tests : [];
    cachedAt = Date.now();
    return cachedTests;
  } catch {
    return cachedTests || [];
  } finally {
    clearTimeout(timer);
  }
}

function pickWeighted(variations) {
  const total = variations.reduce((s, v) => s + Number(v.weight || 0), 0);
  if (total <= 0) return variations[0];

  let r = Math.random() * total;
  for (const v of variations) {
    r -= Number(v.weight || 0);
    if (r <= 0) return v;
  }

  return variations[variations.length - 1];
}

export async function middleware(request) {
  const currentKey = cleanUrlKey(request.nextUrl.origin + request.nextUrl.pathname);
  const tests = await getAbTests();
  const test = tests.find((t) => cleanUrlKey(t.entry_url) === currentKey);

  if (!test || !Array.isArray(test.variations) || test.variations.length === 0) {
    return NextResponse.next();
  }

  const active = test.variations.filter((v) => Number(v.weight || 0) > 0 && v.url);
  if (active.length === 0) return NextResponse.next();

  const cookieName = `ft_ab_${test.id}`;
  const savedId = request.cookies.get(cookieName)?.value;
  let chosen = active.find((v) => String(v.id) === String(savedId));
  if (!chosen) chosen = pickWeighted(active);

  const targetKey = cleanUrlKey(chosen.url);
  let response;

  if (targetKey !== currentKey) {
    const targetUrl = new URL(chosen.url);
    request.nextUrl.searchParams.forEach((val, key) => {
      if (!targetUrl.searchParams.has(key)) targetUrl.searchParams.set(key, val);
    });
    response = NextResponse.redirect(targetUrl, 302);
  } else {
    response = NextResponse.next();
  }

  response.cookies.set(cookieName, String(chosen.id), {
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
  });

  return response;
}

export const config = {
  matcher: ['/((?!_next/|api/|favicon.ico|.*\\..*).*)'],
};
