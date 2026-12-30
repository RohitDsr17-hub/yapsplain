import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** The signed-in person's ids, for scoping every database read and write to their workspace. */
export async function currentOwner() {
  const session = await auth();
  if (!session?.user?.id || !session.user.workspaceId) redirect("/signin");
  return {
    userId: new ObjectId(session.user.id),
    workspaceId: new ObjectId(session.user.workspaceId),
  };
}

/** Same, but null when signed out, for forms that should keep what the person typed. */
export async function currentOwnerOrNull() {
  const session = await auth();
  if (!session?.user?.id || !session.user.workspaceId) return null;
  return {
    userId: new ObjectId(session.user.id),
    workspaceId: new ObjectId(session.user.workspaceId),
  };
}

export const SIGNED_OUT =
  "You've been signed out. Your text is still here: sign in again in a new tab, then come back and try again.";
