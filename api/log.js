export const config = { runtime: 'edge' };

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  }

  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  const readToken = process.env.KV_REST_API_READ_ONLY_TOKEN;

  // 오늘 날짜 키
  const today = new Date().toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).replace(/\. /g, '-').replace('.', '');

  // GET: 로그 조회
  if (req.method === 'GET') {
    try {
      // 최근 7일 키 생성
      const keys = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const k = d.toLocaleDateString('ko-KR', {
          timeZone: 'Asia/Seoul',
          year: 'numeric', month: '2-digit', day: '2-digit'
        }).replace(/\. /g, '-').replace('.', '');
        keys.push(`portal_log_${k}`);
      }

      // MGET으로 한번에 조회
      const res = await fetch(`${url}/mget/${keys.join('/')}`, {
        headers: { Authorization: `Bearer ${readToken}` }
      });
      const json = await res.json();

      const logs = {};
      keys.forEach((key, i) => {
        const dateStr = key.replace('portal_log_', '');
        try {
          logs[dateStr] = json.result[i] ? JSON.parse(JSON.parse(json.result[i])) : null;
        } catch(e) {
          logs[dateStr] = null;
        }
      });

      return new Response(JSON.stringify({ ok: true, logs }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store'
        }
      });
    } catch(e) {
      return new Response(JSON.stringify({ ok: false, error: e.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  }

  // POST: 로그 기록
  if (req.method === 'POST') {
    try {
      const { type } = await req.json(); // 'visit' | 'campaign' | 'register' | 'inventory'
      const key = `portal_log_${today}`;

      // 현재 값 조회
      const getRes = await fetch(`${url}/get/${key}`, {
        headers: { Authorization: `Bearer ${readToken}` }
      });
      const getJson = await getRes.json();

      let current = { visit: 0, campaign: 0, register: 0, inventory: 0 };
      if (getJson.result) {
        try {
          const parsed = JSON.parse(getJson.result);
          current = typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
        } catch(e) {}
      }

      // 카운트 증가
      current[type] = (current[type] || 0) + 1;

      // 저장 (7일 후 자동 만료)
      await fetch(`${url}/set/${key}/ex/604800`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(JSON.stringify(current))
      });

      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    } catch(e) {
      return new Response(JSON.stringify({ ok: false, error: e.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  }

  return new Response('Method not allowed', { status: 405 });
}
