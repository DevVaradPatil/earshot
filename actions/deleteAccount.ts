"use server";

import { updateTag } from "next/cache";

import type { ActionError } from "./mutations";
import { CACHE_TAGS } from "@/libs/cacheTags";
import { logger } from "@/libs/logger";
import { stripe } from "@/libs/stripe";
import { createClient } from "@/libs/supabase/server";
import { supabaseAdmin } from "@/libs/supabaseAdmin";

const scope = "deleteAccount";

/** Ends every subscription. Nobody may be charged for an account that is gone. */
const cancelSubscriptions = async (userId: string) => {
  const { data, error } = await supabaseAdmin
    .from("customers")
    .select("stripe_customer_id")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.stripe_customer_id) return;

  // Without a status this lists everything that has not been canceled yet.
  const { data: subscriptions } = await stripe.subscriptions.list({
    customer: data.stripe_customer_id,
  });
  for (const { id } of subscriptions) await stripe.subscriptions.cancel(id);
};

const removeFiles = async (userId: string) => {
  for (const bucket of ["songs", "images"]) {
    const storage = supabaseAdmin.storage.from(bucket);
    const { data, error } = await storage.list(userId, { limit: 1000 });
    if (error) throw error;
    if (data.length > 0) {
      const removed = await storage.remove(data.map(({ name }) => `${userId}/${name}`));
      if (removed.error) throw removed.error;
    }
  }
};

/** Deletes the caller's own account, and everything that belongs to it. */
export const deleteAccount = async (): Promise<{ deleted: true } | ActionError> => {
  const supabase = await createClient();
  // getUser asks the login service, so a forged cookie cannot name a victim.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  try {
    await cancelSubscriptions(user.id);
    // The rows go with the account. See migration 14.
    const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  } catch (error) {
    logger.error("Account not deleted", { scope, userId: user.id }, error);
    return { error: "Your account could not be deleted. Please try again." };
  }

  // The account is gone by now, so leftovers are ours to clean up, not theirs.
  await removeFiles(user.id).catch((error) =>
    logger.error("Files left behind", { scope, userId: user.id }, error)
  );
  updateTag(CACHE_TAGS.songs);
  return { deleted: true };
};
