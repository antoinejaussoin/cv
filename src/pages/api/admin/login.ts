import type { APIRoute } from "astro";
import {
  createSessionCookie,
  passwordsMatch,
  sessionCookieHeader,
} from "../../../lib/auth";

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");

  if (!passwordsMatch(password)) {
    return new Response(null, {
      status: 303,
      headers: { Location: "/admin/login?error=1" },
    });
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: "/admin",
      "Set-Cookie": sessionCookieHeader(createSessionCookie(), 60 * 60 * 24 * 14),
    },
  });
};
