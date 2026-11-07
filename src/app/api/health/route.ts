// Usado pelo Render para saber se a app está viva.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true });
}
