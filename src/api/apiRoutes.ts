import { login, logout } from "@/api/routes/session/session";

export const apiRoutes = {
  "/api/login": login,

  "/api/logout": logout,

  "/api/hello": {
    async GET(req: Request) {
      return Response.json({
        message: "Hello, world!",
        method: "GET",
      });
    },
    async PUT(req: Request) {
      return Response.json({
        message: "Hello, world!",
        method: "PUT",
      });
    },
  },

  "/api/hello/:name": async (req: Request & { params: { name: string } }) => {
    const params = req.params;
    const name = params['name'] as string;
    return Response.json({
      message: `Hello, ${name}!`,
    });
  },

  "/api/*": async () => {
    return Response.json({
      status: 404,
      message: `404: Route not found.`,
    });
  },
}