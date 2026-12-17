import { memo, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { BookOpen, Clock3, GitBranch, Layers, Library, Network, Search } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { z } from "zod";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "./components/ui/select";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./components/ui/dropdown-menu";
import "./style.css";

const upstream = "https://github.com/expo/code-review-cli";
const revision = "bf66ad8044ee2d6d3a2964282fdd7a775a1f871f";
const record = z.object({
  uid: z.string(),
  key: z.string(),
  title: z.string(),
  number: z.string(),
  kind: z.string(),
  state: z.string(),
  systems: z.array(z.string()),
  author: z.string(),
  date: z.string(),
  related: z.array(z.string()).default([]),
  body: z.string(),
  suffix: z.string(),
});
type Doc = z.infer<typeof record>;
const filename = (doc: Doc) => doc.key + "." + doc.suffix + ".md";
const dateLabel = (date: string) =>
  new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

async function load() {
  const response = await fetch("/api/records?type=LLP&limit=100");
  if (!response.ok) throw new Error("Binder returned HTTP " + response.status);
  const { items, pagination } = z
    .object({
      items: z.array(record),
      pagination: z.object({ hasNext: z.boolean() }),
    })
    .parse(await response.json());
  if (pagination.hasNext) throw new Error("This demo supports up to 100 LLPs");
  if (!items.length) throw new Error("No LLPs found — run binder docs sync llp and reload");
  return items.sort((a, b) => a.number.localeCompare(b.number));
}

const original = (doc: Doc) => upstream + "/blob/" + revision + "/llp/" + filename(doc);

function route(params: URLSearchParams, changes: Record<string, string | null>) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  return "?" + next;
}

type Collection = { docs: Doc[]; doc: Doc };

const Body = memo(function Body({ docs, doc }: Collection) {
  return (
    <div className="prose">
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={{
          a: ({ href, children }) => {
            if (!href) return children;
            if (href.startsWith("#")) return <a href={href}>{children}</a>;
            const url = new URL(href, original(doc));
            const target = docs.find((d) => original(d) === url.origin + url.pathname);
            return target ? (
              <Link to={"?doc=" + target.number + url.hash}>{children}</Link>
            ) : (
              <a href={url.href}>{children}</a>
            );
          },
        }}
      >
        {doc.body}
      </Markdown>
    </div>
  );
});

function Details({ doc }: { doc: Doc }) {
  const [copy, setCopy] = useState("Details");
  async function copyCommand() {
    const key = "'" + doc.key.replaceAll("'", "'\\''") + "'";
    try {
      await navigator.clipboard.writeText(
        "binder read " + key + " -f 'number,title,state,related(number,title,state)' --format yaml",
      );
      setCopy("Copied");
    } catch {
      setCopy("Copy failed");
    }
    setTimeout(() => setCopy("Details"), 1800);
  }

  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      <span className="rounded-md bg-accent px-2 py-1 font-mono text-xs font-semibold text-primary">
        LLP {doc.number}
      </span>
      <span>{doc.kind}</span>
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden
          className={`size-2 rounded-full ${doc.state === "Active" ? "bg-success" : "bg-warning"}`}
        />
        {doc.state}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button className="ml-auto h-8 px-2.5" />}>
          <span aria-live="polite">{copy}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <div className="space-y-1 px-2.5 py-2 text-muted-foreground">
            <p className="font-medium text-foreground">{doc.author}</p>
            <p>{dateLabel(doc.date)}</p>
            <p>Systems: {doc.systems.join(", ")}</p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={copyCommand}>Copy Binder query</DropdownMenuItem>
          <DropdownMenuItem render={<a href={original(doc)} target="_blank" rel="noreferrer" />}>
            Original on GitHub
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Related({ doc, docs, select }: Collection & { select: (other: Doc) => string }) {
  const groups = Map.groupBy(
    docs.filter((other) => other !== doc),
    (other) => {
      const outgoing = doc.related.includes(other.uid);
      const incoming = other.related.includes(doc.uid);
      if (outgoing && incoming) return "Mutual links";
      if (outgoing) return "Outgoing only";
      if (incoming) return "Incoming only";
      return null;
    },
  );
  groups.delete(null);
  if (!groups.size) return <p className="text-muted-foreground">No related documents</p>;
  return Array.from(groups, ([label, items]) => (
    <section key={label} className="mb-8">
      <h2 className="mb-2 text-sm font-semibold">{label}</h2>
      <ul className="divide-y divide-border">
        {items.map((other) => (
          <li key={other.uid}>
            <Link to={select(other)} className="flex items-baseline gap-4 py-3 hover:text-primary">
              <span className="text-sm text-muted-foreground tabular-nums">{other.number}</span>
              <span className="flex-1">{other.title}</span>
              <span className="text-sm text-muted-foreground">{other.state}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ));
}

function Reader({ doc, docs, select }: Collection & { select: (other: Doc) => string }) {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const links = params.has("links");
  const article = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const anchor = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (anchor) anchor.scrollIntoView();
    else article.current?.scrollTo(0, 0);
  }, [doc, links, hash]);

  return (
    <article ref={article} className="min-w-0 overflow-auto">
      <div className="mx-auto max-w-3xl px-5 pt-7 pb-24 md:px-10 md:pt-12">
        <Link
          className="mb-6 block text-sm text-primary md:hidden"
          to={route(params, { doc: null, links: null })}
        >
          Browse documents
        </Link>
        <Details key={doc.uid} doc={doc} />
        <h1 className="mt-3 text-2xl leading-tight font-semibold tracking-tight text-balance md:text-[1.875rem]">
          {doc.title}
        </h1>
        <Tabs
          className="mt-6"
          value={links ? "related" : "document"}
          onValueChange={(value) =>
            navigate(route(params, { doc: doc.number, links: value === "related" ? "" : null }))
          }
        >
          <TabsList aria-label="Document view">
            <TabsTrigger value="document">
              <BookOpen className="size-4" />
              Document
            </TabsTrigger>
            <TabsTrigger value="related">
              <Network className="size-4" />
              Related
            </TabsTrigger>
          </TabsList>
          <TabsContent value="document" keepMounted>
            <Body doc={doc} docs={docs} />
          </TabsContent>
          <TabsContent value="related">
            <Related doc={doc} docs={docs} select={select} />
          </TabsContent>
        </Tabs>
      </div>
    </article>
  );
}

function Filter({
  label,
  all,
  value,
  options,
  onChange,
}: {
  label: string;
  all: string;
  value: string;
  options: string[];
  onChange: (value: string | null) => void;
}) {
  return (
    <Select value={value || all} onValueChange={(next) => onChange(next === all ? null : next)}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {[all, ...new Set(options)].map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Explorer({ docs }: { docs: Doc[] }) {
  const [params, setParams] = useSearchParams();
  const system = params.get("system") ?? "";
  const timeline = params.has("timeline");
  const query = params.get("q") ?? "";
  const kind = params.get("kind") ?? "";
  const state = params.get("state") ?? "";
  const hasFilters = Boolean(query || system || kind || state);

  function filter(field: "q" | "system" | "kind" | "state" | "timeline", value: string | null) {
    setParams(route(params, { [field]: value }), {
      replace: field === "q",
    });
  }

  const filtered = docs.filter(
    (d) =>
      (!system || d.systems.includes(system)) &&
      (!kind || d.kind === kind) &&
      (!state || d.state === state) &&
      (!query ||
        [d.number, d.title, d.author, ...d.systems, d.body].some((value) =>
          value.toLowerCase().includes(query.trim().toLowerCase()),
        )),
  );
  if (timeline) filtered.sort((a, b) => b.date.localeCompare(a.date));
  const selected = docs.find((d) => d.number === params.get("doc")) ?? filtered[0];
  const groups = Map.groupBy(filtered, (d) => (timeline ? dateLabel(d.date) : d.kind));
  const select = (doc: Doc) =>
    doc === selected || filtered.includes(doc)
      ? route(params, { doc: doc.number, links: null })
      : "?doc=" + doc.number;
  const reading = Boolean(selected && params.has("doc"));
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selected, reading, timeline, system, query, kind, state]);

  return (
    <main className="grid h-dvh md:grid-cols-[21rem_minmax(0,1fr)]">
      <aside
        className={`${reading ? "hidden md:flex" : "flex"} min-h-0 flex-col bg-background text-foreground`}
      >
        <div className="space-y-3 px-5 pt-6 pb-3">
          <header className="mb-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2.5 text-xl font-semibold tracking-tight">
                <Layers className="size-7 text-primary" strokeWidth={2.4} />
                LLP Explorer
              </h2>
              {hasFilters && (
                <button
                  className="text-sm text-primary hover:underline"
                  aria-label="Reset filters"
                  onClick={() =>
                    setParams(route(params, { q: null, system: null, kind: null, state: null }))
                  }
                >
                  Reset
                </button>
              )}
            </div>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <GitBranch className="size-4" />
              expo/code-review-cli
            </p>
          </header>
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
            <Input
              type="search"
              className="pl-9"
              placeholder="Search documents"
              aria-label="Search documents"
              value={query}
              onChange={(e) => filter("q", e.target.value || null)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Filter
              label="System"
              all="All systems"
              value={system}
              options={docs.flatMap((d) => d.systems).sort()}
              onChange={(value) => filter("system", value)}
            />
            <Button
              aria-pressed={timeline}
              className="aria-pressed:bg-raised aria-pressed:border-primary aria-pressed:text-primary"
              onClick={() => filter("timeline", timeline ? null : "")}
            >
              <Clock3 className="size-4" /> Timeline
            </Button>
            <Filter
              label="Document type"
              all="All types"
              value={kind}
              options={docs.map((d) => d.kind)}
              onChange={(value) => filter("kind", value)}
            />
            <Filter
              label="Status"
              all="All statuses"
              value={state}
              options={docs.map((d) => d.state)}
              onChange={(value) => filter("state", value)}
            />
          </div>
        </div>
        <div ref={list} className="min-h-0 overflow-auto px-2 pb-8">
          {!filtered.length && <p className="p-3 text-sm text-muted-foreground">No matches</p>}
          {Array.from(groups, ([name, items]) => (
            <section key={name}>
              <h3 className="flex items-center gap-2 px-3 pt-5 pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {timeline ? <Clock3 className="size-4" /> : <Library className="size-4" />}
                {name}
              </h3>
              {items.map((d) => (
                <Link
                  key={d.uid}
                  className="entry flex gap-3 rounded-lg px-3 py-2.5 text-sm leading-5 hover:bg-muted"
                  to={select(d)}
                  aria-current={selected === d}
                >
                  <span className="font-mono text-muted-foreground">{d.number}</span>
                  <span>{d.title}</span>
                </Link>
              ))}
            </section>
          ))}
        </div>
      </aside>
      {selected && (
        <div className={`${reading ? "grid" : "hidden md:grid"} min-w-0 min-h-0`}>
          <Reader doc={selected} docs={docs} select={select} />
        </div>
      )}
    </main>
  );
}

const root = createRoot(document.getElementById("root")!);
load()
  .then((docs) =>
    root.render(
      <BrowserRouter>
        <Explorer docs={docs} />
      </BrowserRouter>,
    ),
  )
  .catch((error) =>
    root.render(
      <p role="alert" className="p-6">
        {error instanceof Error &&
        (error.message.startsWith("No LLPs") || error.message.startsWith("This demo"))
          ? error.message
          : "Could not load documents — check Binder and reload"}
      </p>,
    ),
  );
