// Containment for the retired Atelier deployment. No storage binding is read.
export function onRequest() {
  return new Response(null, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
