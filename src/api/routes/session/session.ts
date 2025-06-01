import { BunRequest } from "bun";

export function login(req: BunRequest) {
  const cookies = req.cookies;

  // Set a cookie with various options
  cookies.set("user_id", "12345", {
    maxAge: 60 * 60 * 24 * 7, // 1 week
    httpOnly: true,
    secure: true,
    path: "/",
  });

  // Add a theme preference cookie
  cookies.set("theme", "dark");

  // Modified cookies from the request are automatically applied to the response
  return new Response("Login successful");
}

export function logout(req: BunRequest) {
  // Delete the user_id cookie
  req.cookies.delete("user_id", {
    path: "/",
  });

  return new Response("Logged out successfully");
}