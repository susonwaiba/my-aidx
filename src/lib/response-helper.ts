export const AdditionalResponseHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
  "content-type": "application/json",
};

export function buildJsonResponse(data: any, init?: ResponseInit): Response {
  return Response.json(data, {
    ...init,
    headers: {
      ...AdditionalResponseHeaders,
      ...init?.headers,
    },
  });
}
