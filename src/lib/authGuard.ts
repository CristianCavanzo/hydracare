import { auth } from "@/auth";

export async function getAuthenticatedUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export function unauthorizedMessage() {
  return "Debes iniciar sesión con Google para usar HydraCare.";
}
