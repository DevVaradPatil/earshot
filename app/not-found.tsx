import Link from "next/link";

import { buttonClass } from "@/components/Button";
import Page from "@/components/Page";

const NotFound = () => (
  <Page
    title="Page not found"
    description="It may have been removed, or the link may be wrong."
    actions={
      <Link href="/" className={buttonClass()}>
        Go home
      </Link>
    }
  >
    {null}
  </Page>
);

export default NotFound;
