export function GET() {
  return Response.json({
    service: "Orion API",
    health: "/health",
    preview: process.env.VERCEL_ENV === "preview",
  });
}
