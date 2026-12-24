import type { Metadata } from "next";

import Page from "@/components/Page";
import SignedIn from "@/components/SignedIn";
import AccountDetails from "./components/AccountDetails";
import DeleteAccount from "./components/DeleteAccount";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

const Account = () => (
  <Page title="Account">
    <SignedIn>
      <AccountDetails />
      <DeleteAccount />
    </SignedIn>
  </Page>
);

export default Account;
