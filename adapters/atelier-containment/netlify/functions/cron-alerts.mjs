// An existing host schedule may still invoke this entry after the HTTP routes retire.
export default function retiredSchedule() {
  return new Response(null, { status: 204 });
}
