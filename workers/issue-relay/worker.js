const ALLOWED_LABELS = new Set(['bug', 'ui', 'enhancement', 'android']);
const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_SHOTS = 4;
const MAX_SHOT_BYTES = 650 * 1024;
const MAX_REPORTS_PER_HOUR_USER = 5;
const MAX_REPORTS_PER_DAY_USER = 5;
const MAX_REPORTS_PER_MONTH_USER = 30;
// Safe global ceiling (max 4 shots/report -> <= 140 reports * ~7 writes = 980 < 1,000 KV writes/day free cap)
const MAX_DAILY_REPORTS_GLOBAL = 140;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function nextUtcMidnightInfo(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const nextMidnightMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
  const resetInSeconds = Math.max(60, Math.ceil((nextMidnightMs - nowMs) / 1000));
  return {
    dayKey: d.toISOString().slice(0, 10),
    retryAtIso: new Date(nextMidnightMs).toISOString(),
    resetInSeconds,
  };
}

function nextUtcMonthInfo(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const nextMonthMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0);
  const resetInSeconds = Math.max(3600, Math.ceil((nextMonthMs - nowMs) / 1000));
  return {
    monthKey: d.toISOString().slice(0, 7),
    retryAtIso: new Date(nextMonthMs).toISOString(),
    resetInSeconds,
  };
}

function decodeBase64Bytes(b64) {
  const clean = b64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      const reset = nextUtcMidnightInfo();
      const dayUsed = Number((await env.ISSUE_SHOTS.get(`rl_day:${reset.dayKey}`)) || '0');
      const available = Boolean(env.GITHUB_ISSUE_TOKEN) && dayUsed < MAX_DAILY_REPORTS_GLOBAL;
      return jsonResponse({
        ok: true,
        service: 'munshi-issue-relay',
        configured: Boolean(env.GITHUB_ISSUE_TOKEN),
        available,
        dailyRemaining: Math.max(0, MAX_DAILY_REPORTS_GLOBAL - dayUsed),
        limits: {
          perHour: MAX_REPORTS_PER_HOUR_USER,
          perDay: MAX_REPORTS_PER_DAY_USER,
          perMonth: MAX_REPORTS_PER_MONTH_USER,
          globalDaily: MAX_DAILY_REPORTS_GLOBAL,
          maxScreenshots: MAX_SHOTS,
          videosAllowed: false,
        },
        retryAtIso: available ? null : reset.retryAtIso,
      });
    }

    if (request.method === 'GET' && url.pathname.startsWith('/shot/')) {
      const shotId = url.pathname.slice(6).replace(/[^a-zA-Z0-9_-]/g, '');
      if (!shotId) return new Response('Not found', { status: 404, headers: CORS_HEADERS });

      const result = await env.ISSUE_SHOTS.getWithMetadata(`shot:${shotId}`, { type: 'arrayBuffer' });
      if (!result || !result.value) {
        return new Response('Not found', { status: 404, headers: CORS_HEADERS });
      }
      const contentType =
        result.metadata && typeof result.metadata.contentType === 'string' && ALLOWED_MIMES.has(result.metadata.contentType)
          ? result.metadata.contentType
          : 'image/png';

      return new Response(result.value, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
          ...CORS_HEADERS,
        },
      });
    }

    if (request.method !== 'POST' || url.pathname !== '/report') {
      return jsonResponse({ ok: false, error: 'Not found' }, 404);
    }

    if (!env.GITHUB_ISSUE_TOKEN) {
      console.error(JSON.stringify({ event: 'missing_github_token' }));
      return jsonResponse(
        {
          ok: false,
          code: 'TOKEN_NOT_CONFIGURED',
          error: 'GITHUB_ISSUE_TOKEN secret is not configured on Cloudflare Worker yet.',
        },
        503,
      );
    }

    const nowMs = Date.now();
    const dailyInfo = nextUtcMidnightInfo(nowMs);
    const monthInfo = nextUtcMonthInfo(nowMs);

    try {
      // 1. Global free-tier daily stop
      const dayKey = `rl_day:${dailyInfo.dayKey}`;
      const dailyCount = Number((await env.ISSUE_SHOTS.get(dayKey)) || '0');
      if (dailyCount >= MAX_DAILY_REPORTS_GLOBAL) {
        return jsonResponse(
          {
            ok: false,
            code: 'DAILY_LIMIT_REACHED',
            retryAtIso: dailyInfo.retryAtIso,
            resetInSeconds: dailyInfo.resetInSeconds,
            error: 'Free daily report quota reached. Relay pauses automatically until reset.',
          },
          429,
        );
      }

      // 2. Per-user hourly cap (5/hr)
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const hourBucket = Math.floor(nowMs / 3_600_000);
      const rlHourKey = `rl:${ip}:${hourBucket}`;
      const ipHourCount = Number((await env.ISSUE_SHOTS.get(rlHourKey)) || '0');
      if (ipHourCount >= MAX_REPORTS_PER_HOUR_USER) {
        const nextHourMs = (hourBucket + 1) * 3_600_000;
        return jsonResponse(
          {
            ok: false,
            code: 'USER_HOURLY_LIMIT',
            retryAtIso: new Date(nextHourMs).toISOString(),
            resetInSeconds: Math.max(60, Math.ceil((nextHourMs - nowMs) / 1000)),
            error: `Hourly limit of ${MAX_REPORTS_PER_HOUR_USER} reports reached.`,
          },
          429,
        );
      }

      const rawLength = Number(request.headers.get('content-length') || '0');
      if (rawLength > 4 * 1024 * 1024) {
        return jsonResponse({ ok: false, error: 'Payload too large (max 4 MB).' }, 413);
      }

      const data = await request.json();
      const deviceId = String(data?.deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);

      // 3. Per-user daily (5/day) + monthly (30/month) caps across IP & deviceId
      const ipDayKey = `rl_d_ip:${ip}:${dailyInfo.dayKey}`;
      const devDayKey = deviceId ? `rl_d_dev:${deviceId}:${dailyInfo.dayKey}` : '';
      const ipMonthKey = `rl_m_ip:${ip}:${monthInfo.monthKey}`;
      const devMonthKey = deviceId ? `rl_m_dev:${deviceId}:${monthInfo.monthKey}` : '';

      const [ipDayCount, devDayCount, ipMonthCount, devMonthCount] = await Promise.all([
        env.ISSUE_SHOTS.get(ipDayKey).then((v) => Number(v || '0')),
        devDayKey ? env.ISSUE_SHOTS.get(devDayKey).then((v) => Number(v || '0')) : Promise.resolve(0),
        env.ISSUE_SHOTS.get(ipMonthKey).then((v) => Number(v || '0')),
        devMonthKey ? env.ISSUE_SHOTS.get(devMonthKey).then((v) => Number(v || '0')) : Promise.resolve(0),
      ]);

      if (ipDayCount >= MAX_REPORTS_PER_DAY_USER || devDayCount >= MAX_REPORTS_PER_DAY_USER) {
        return jsonResponse(
          {
            ok: false,
            code: 'USER_DAILY_LIMIT',
            retryAtIso: dailyInfo.retryAtIso,
            resetInSeconds: dailyInfo.resetInSeconds,
            error: `Daily limit of ${MAX_REPORTS_PER_DAY_USER} reports reached on this device.`,
          },
          429,
        );
      }

      if (ipMonthCount >= MAX_REPORTS_PER_MONTH_USER || devMonthCount >= MAX_REPORTS_PER_MONTH_USER) {
        return jsonResponse(
          {
            ok: false,
            code: 'USER_MONTHLY_LIMIT',
            retryAtIso: monthInfo.retryAtIso,
            resetInSeconds: monthInfo.resetInSeconds,
            error: `Monthly limit of ${MAX_REPORTS_PER_MONTH_USER} reports reached on this device.`,
          },
          429,
        );
      }

      const title = String(data?.title || '').trim().slice(0, 140);
      const details = String(data?.details || '').trim().slice(0, 4000);
      const kindLabel = String(data?.kindLabel || 'Bug').trim().slice(0, 32);
      const envLine = String(data?.envLine || '').trim().slice(0, 300);
      const rawLabels = Array.isArray(data?.labels) ? data.labels : [];
      const labels = rawLabels
        .map((l) => String(l).trim().toLowerCase())
        .filter((l) => ALLOWED_LABELS.has(l));

      if (title.length < 3) {
        return jsonResponse({ ok: false, error: 'Please enter a short issue title (at least 3 characters).' }, 400);
      }

      // 4. Reject videos / oversized files — strictly PNG/JPEG/WebP up to 4 images
      const shots = Array.isArray(data?.screenshots) ? data.screenshots.slice(0, MAX_SHOTS) : [];
      const shotUrls = [];
      for (const shot of shots) {
        const mime = String(shot?.mimeType || '').toLowerCase();
        const b64 = String(shot?.base64 || '');
        if (!b64) continue;
        if (!ALLOWED_MIMES.has(mime)) {
          return jsonResponse({ ok: false, error: 'Screenshots only (PNG, JPEG, WebP) — videos are not allowed.' }, 400);
        }
        const bytes = decodeBase64Bytes(b64);
        if (bytes.byteLength === 0 || bytes.byteLength > MAX_SHOT_BYTES) {
          return jsonResponse({ ok: false, error: 'One screenshot exceeds 650 KB after compression.' }, 400);
        }
        const shotId = crypto.randomUUID();
        await env.ISSUE_SHOTS.put(`shot:${shotId}`, bytes.buffer, {
          metadata: { contentType: mime },
        });
        shotUrls.push(`${url.origin}/shot/${shotId}`);
      }

      const bodyParts = [
        '### Details',
        details || '_No extra description provided._',
        '',
        '### Environment',
        `- **Category:** ${kindLabel}`,
        ...(envLine ? [`- **Client:** ${envLine}`] : []),
        '- **Submitted via:** In-App Issue Relay (No GitHub login required)',
      ];

      if (shotUrls.length > 0) {
        bodyParts.push('', '### Screenshots');
        shotUrls.forEach((shotUrl, idx) => {
          bodyParts.push(`![Screenshot ${idx + 1}](${shotUrl})`);
        });
      }

      const ghRes = await fetch('https://api.github.com/repos/shreyaass/munshi/issues', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.GITHUB_ISSUE_TOKEN}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'munshi-issue-relay/1.0',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          title: `[${kindLabel}] ${title}`,
          body: bodyParts.join('\n'),
          labels: labels.length > 0 ? labels : ['bug'],
        }),
      });

      if (!ghRes.ok) {
        const errText = await ghRes.text();
        console.error(JSON.stringify({ event: 'github_api_error', status: ghRes.status, errText: errText.slice(0, 300) }));
        return jsonResponse({ ok: false, error: `GitHub API returned ${ghRes.status}.` }, 502);
      }

      const issue = await ghRes.json();
      const writes = [
        env.ISSUE_SHOTS.put(rlHourKey, String(ipHourCount + 1), { expirationTtl: 3600 }),
        env.ISSUE_SHOTS.put(dayKey, String(dailyCount + 1), { expirationTtl: dailyInfo.resetInSeconds + 120 }),
        env.ISSUE_SHOTS.put(ipDayKey, String(ipDayCount + 1), { expirationTtl: dailyInfo.resetInSeconds + 120 }),
        env.ISSUE_SHOTS.put(ipMonthKey, String(ipMonthCount + 1), { expirationTtl: monthInfo.resetInSeconds + 120 }),
      ];
      if (devDayKey) {
        writes.push(env.ISSUE_SHOTS.put(devDayKey, String(devDayCount + 1), { expirationTtl: dailyInfo.resetInSeconds + 120 }));
      }
      if (devMonthKey) {
        writes.push(env.ISSUE_SHOTS.put(devMonthKey, String(devMonthCount + 1), { expirationTtl: monthInfo.resetInSeconds + 120 }));
      }
      await Promise.all(writes);

      console.log(JSON.stringify({ event: 'issue_created', number: issue.number, dailyCount: dailyCount + 1 }));
      return jsonResponse(
        {
          ok: true,
          issueNumber: issue.number,
          issueUrl: issue.html_url,
          shotCount: shotUrls.length,
        },
        201,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(JSON.stringify({ event: 'relay_exception', error: msg }));
      if (/limit|quota|1027|kv/i.test(msg)) {
        return jsonResponse(
          {
            ok: false,
            code: 'FREE_QUOTA_EXCEEDED',
            retryAtIso: dailyInfo.retryAtIso,
            resetInSeconds: dailyInfo.resetInSeconds,
            error: 'Free daily quota reached. Relay paused automatically until reset.',
          },
          503,
        );
      }
      return jsonResponse({ ok: false, error: 'Failed to process issue report.' }, 500);
    }
  },
};
