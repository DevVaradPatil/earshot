"use client";

import { useState } from "react";
import toast from "react-hot-toast";

import Button from "@/components/Button";
import useSubscribeModal from "@/hooks/useSubscribeModal";
import { useUser } from "@/hooks/useUser";
import { postData } from "@/libs/helpers";

const PROVIDER_NAMES: Record<string, string> = {
  email: "Email",
  google: "Google",
  github: "GitHub",
};

const AccountDetails = () => {
  const openSubscribe = useSubscribeModal((state) => state.onOpen);
  const { isLoading, subscription, user } = useUser();
  const [isOpening, setIsOpening] = useState(false);

  // Missing for some sign-in methods.
  const providers: string[] = user?.app_metadata?.providers ?? [];

  const openPortal = async () => {
    setIsOpening(true);
    try {
      const { url } = await postData({ url: "/api/create-portal-link" });
      window.location.assign(url);
    } catch (error) {
      toast.error((error as Error).message);
      setIsOpening(false);
    }
  };

  const details = [
    ["Name", user?.user_metadata.full_name],
    ["Email", user?.email],
    ["Signs in with", providers.map((p) => PROVIDER_NAMES[p] ?? p).join(", ")],
  ].filter(([, value]) => value);

  return (
    <>
      <dl className="grid max-w-xl grid-cols-[auto_1fr] gap-x-8 gap-y-3">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 mb-2 text-xl font-bold">Plan</h2>
      {subscription ? (
        <>
          <p className="mb-4 text-muted">
            You are on the {subscription.prices?.products?.name ?? "Premium"} plan.
          </p>
          <Button disabled={isOpening} onClick={openPortal}>
            Manage subscription
          </Button>
        </>
      ) : (
        !isLoading && (
          <>
            <p className="mb-4 text-muted">
              You are on the free plan, with room for 5 uploads. Premium gives you 25.
            </p>
            <Button onClick={openSubscribe}>See Premium</Button>
          </>
        )
      )}
    </>
  );
};

export default AccountDetails;
