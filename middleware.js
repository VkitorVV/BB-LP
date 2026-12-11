import { NextResponse } from 'next/server';

const MITRACK_ORIGIN = 'https://mitrack.discloud.app';
const OPERATION_ID = 'l-X00kYy_4iFzgBX';
const DATA_KEY = 'mtk_a8LBPrEsyfqqCuHc.czCZQ3KlfF_6dGPWl2dhlQ.C2gMsrdBxhA0Czj2ff4EASvP1IRxlGt4AoXcURqd2KdSK4UKZzpDRjDNnRMR_eUBLHFTHtnR9R_7AXuhJP4y-9INsZIRs2QdWWc';
const CACHE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 2_500;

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
  if (cachedTests && Date.now() - cachedAt < CACHE_TTL_MS) {
    return { tests: cachedTests, source: 'cache' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const url = `${MITRACK_ORIGIN}/api/mt/c?id=${encodeURIComponent(OPERATION_ID)}&op=${encodeURIComponent(OPERATION_ID)}&key=${encodeURIComponent(DATA_KEY)}`;
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return { tests: cachedTests || [], source: `http-${res.status}` };

    const data = await res.json();
    cachedTests = Array.isArray(data?.ab_tests) ? data.ab_tests : [];
    cachedAt = Date.now();
    return { tests: cachedTests, source: `fresh-${cachedTests.length}` };
  } catch (err) {
    return { tests: cachedTests || [], source: `err-${err?.name || 'fetch'}` };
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
  const { tests, source } = await getAbTests();
  const test = tests.find((t) => cleanUrlKey(t.entry_url) === currentKey);

  if (!test || !Array.isArray(test.variations) || test.variations.length === 0) {
    const res = NextResponse.next();
    res.headers.set('x-mitrack-ab', `pass:${source}`);
    return res;
  }

  const active = test.variations.filter((v) => Number(v.weight || 0) > 0 && v.url);
  if (active.length === 0) {
    const res = NextResponse.next();
    res.headers.set('x-mitrack-ab', `no-active:${source}`);
    return res;
  }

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
    response.headers.set('x-mitrack-ab', `redirect:${source}`);
  } else {
    response = NextResponse.next();
    response.headers.set('x-mitrack-ab', `stay:${source}`);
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
