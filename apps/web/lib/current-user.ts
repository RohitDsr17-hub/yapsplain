import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** The signed-in person's ids, for scoping every database read and write to their workspace. */
export async function currentOwner() {
  const session = await auth();
  if (!session?.user?.id || !session.user.workspaceId) redirect("/signin");
  return { userId: new ObjectId(session.user.id), workspaceId: new ObjectId(session.user.workspaceId) };
}
