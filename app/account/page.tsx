import type { Metadata } from "next";

import Page from "@/components/Page";
import SignedIn from "@/components/SignedIn";
import AccountDetails from "./components/AccountDetails";

export const metadata: Metadata = { title: "Account" };

const Account = () => (
  <Page title="Account">
    <SignedIn>
      <AccountDetails />
    </SignedIn>
  </Page>
);

export default Account;
