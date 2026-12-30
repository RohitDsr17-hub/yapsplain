import { ObjectId } from "mongodb";
import { z } from "zod";

// Shapes from the database design doc (People and workspaces). Other collections are added
// with the features that use them.

const objectId = z.instanceof(ObjectId);
/** Emails are stored lower-case everywhere, so sign-in can match an invite exactly. */
const email = z
  .string()
  .email()
  .refine((e) => e === e.toLowerCase(), "email must be lower-case");
/** Free videos per person before a paid plan is needed. */
export const FREE_VIDEO_LIMIT = 3;

const timestamps = { createdAt: z.date(), updatedAt: z.date() };

export const userSchema = z.object({
  _id: objectId,
  email,
  name: z.string().nullish(),
  image: z.string().nullish(),
  emailVerified: z.date().nullish(),
  role: z.enum(["admin", "member"]),
  status: z.enum(["active", "removed"]),
  workspaceId: objectId,
  dailyVideoLimit: z.number().int().min(0).max(100).default(10),
  // Pricing (gR, 30 Dec 2026): everyone starts on "free" with FREE_VIDEO_LIMIT videos; paid plans
  // come once posting works, and early subscribers keep a founder price while they stay subscribed.
  plan: z.enum(["free", "founder", "paid"]).default("free"),
  freeVideosUsed: z.number().int().min(0).default(0),
  founderPriceInr: z.number().int().positive().nullable().default(null),
  lastSeenAt: z.date().nullish(),
  ...timestamps,
});
export type User = z.infer<typeof userSchema>;

export const workspaceSchema = z.object({
  _id: objectId,
  ownerId: objectId,
  niche: z.string().max(200).default(""),
  timeZone: z.string().default("Asia/Kolkata"),
  defaultVoiceId: z.enum(["sarah", "george"]).default("sarah"),
  defaultTheme: z.enum(["light", "dark"]).default("light"),
  appTheme: z.enum(["light", "dark", "system"]).default("system"),
  lastRenderStartAt: z.date().nullable().default(null),
  storageBytes: z.number().int().min(0).default(0),
  ...timestamps,
});
export type Workspace = z.infer<typeof workspaceSchema>;

export const inviteSchema = z.object({
  _id: objectId,
  email,
  tokenHash: z.string().length(64),
  invitedBy: objectId,
  dailyVideoLimit: z.number().int().min(0).max(100),
  status: z.enum(["pending", "used", "cancelled"]),
  expiresAt: z.date(),
  acceptedAt: z.date().nullable(),
  ...timestamps,
});
export type Invite = z.infer<typeof inviteSchema>;

export const appSettingsSchema = z.object({
  _id: z.literal("global"),
  maxActiveRenders: z.number().int().min(1).max(20).default(3),
  ...timestamps,
});
export type AppSettings = z.infer<typeof appSettingsSchema>;

/** A new workspace with every default filled in. */
export function newWorkspace(ownerId: ObjectId, now = new Date()): Workspace {
  return workspaceSchema.parse({
    _id: new ObjectId(),
    ownerId,
    createdAt: now,
    updatedAt: now,
  });
}

/** True when a free user still has free videos left (paid and founder plans use their plan's limits). */
export function hasFreeVideosLeft(
  user: Pick<User, "plan" | "freeVideosUsed">,
): boolean {
  return user.plan !== "free" || user.freeVideosUsed < FREE_VIDEO_LIMIT;
}
