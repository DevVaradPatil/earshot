interface PageProps {
  title: string;
  /** What the page is about, such as "Artist". Shown above the title. */
  kind?: string;
  /** Artwork beside the title. */
  cover?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** The heading and spacing every page shares. */
const Page: React.FC<PageProps> = ({
  title,
  kind,
  cover,
  description,
  actions,
  children,
}) => (
  <div className="page-in mx-auto w-full max-w-7xl px-4 pt-2 pb-12 md:px-8">
    <header className="mb-6 flex flex-col gap-x-6 gap-y-4 sm:flex-row sm:items-end">
      {cover}
      <div className="min-w-0 flex-1">
        {kind && <p className="mb-1 text-sm font-medium text-muted">{kind}</p>}
        <h1
          className={`font-wide text-balance wrap-anywhere ${cover ? "text-3xl md:text-5xl" : "text-3xl"}`}
        >
          {title}
        </h1>
        {description && <div className="mt-2 text-muted">{description}</div>}
        {actions && (
          <div className="mt-4 flex flex-wrap items-center gap-3">{actions}</div>
        )}
      </div>
    </header>
    {children}
  </div>
);

/** The grid used for covers of any kind. Six always fill whole rows. */
export const CardGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-6">
    {children}
  </ul>
);

export const Section: React.FC<{
  title: string;
  href?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, href, children }) => (
  <section className="mt-10">
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="text-xl font-bold">{title}</h2>
      {href}
    </div>
    {children}
  </section>
);

export default Page;
