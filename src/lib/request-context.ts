import { cache } from "react";
import { cookies, headers } from "next/headers";
import { resolveSsrCountryCode } from "@/utils/site-url";

export const getRequestContext = cache(async () => {
  const cookieStore = await cookies();
  const headerStore = await headers();

  return {
    countryCode: resolveSsrCountryCode(headerStore, cookieStore),

    token: cookieStore.get("token")?.value,

    pathname: headerStore.get("x-pathname") ?? "",
  };
});