import { NextResponse } from "next/server";

import { getApiBaseUrl } from "@/lib/format";

const CART_COOKIE = "varejao_cart";

function getSetCookies(headers: Headers): string[] {
  const maybe = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybe === "function") return maybe.call(headers);
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

export async function GET(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const response = await fetch(`${getApiBaseUrl()}/v1/store/cart`, {
    headers: {
      ...(cookie ? { cookie } : {}),
    },
    cache: "no-store",
  });

  const data = await response.text();
  const next = new NextResponse(data, {
    status: response.status,
    headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
  });

  for (const value of getSetCookies(response.headers)) {
    next.headers.append("set-cookie", value);
  }

  return next;
}

export async function POST(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const hasGuestCart = cookie
    .split(";")
    .map((p) => p.trim())
    .some((p) => p.startsWith(`${CART_COOKIE}=`));

  if (!hasGuestCart) {
    return new NextResponse(null, { status: 204 });
  }

  const response = await fetch(`${getApiBaseUrl()}/v1/store/cart/merge`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    cache: "no-store",
  });

  const data = await response.text();
  const next = new NextResponse(data, {
    status: response.status,
    headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
  });

  for (const value of getSetCookies(response.headers)) {
    next.headers.append("set-cookie", value);
  }

  return next;
}
