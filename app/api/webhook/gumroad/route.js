// Gumroad was replaced by Kelviq. Keep this legacy endpoint inert so old or
// spoofed Gumroad pings cannot consume imported keys or send buyer emails.
export async function POST() {
  return new Response("Gumroad integration is disabled.", { status: 410 });
}
