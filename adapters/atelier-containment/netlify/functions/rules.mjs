export const config = { path: '/api/rules' };
export default function retired() {
  return new Response(null, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
