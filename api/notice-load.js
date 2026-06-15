export const config = { runtime: 'edge' };

export default async function handler(req) {
  try {
    const url = process.env.KV_REST_API_URL;
    const token = process.env.KV_REST_API_READ_ONLY_TOKEN;

    const res = await fetch(`${url}/get/portalNotice`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const json = await res.json();

    let text = null;
    if (json.result) {
      try {
        const parsed = JSON.parse(json.result);
        text = typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
      } catch(e) {
        text = json.result;
      }
    }

    return new Response(JSON.stringify({ ok: true, text }), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store'
      }
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }
}
