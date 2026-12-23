"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getCtx } from "@/lib/auth";

export async function chooseYear(fd: FormData) {
  const ctx = await getCtx();
  const id = String(fd.get("year_id") ?? "");
  if (ctx.years.some((y) => y.id === id)) (await cookies()).set("kt_year", id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 180 });
  revalidatePath("/", "layout");
}
