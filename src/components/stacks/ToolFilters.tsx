import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownWideNarrow, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedSearch } from "@/components/ui/animated-search";
import { BlobSelect } from "@/components/ideas/BlobSelect";
import { ChipMultiSelect } from "@/components/ideas/ChipMultiSelect";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  bestOptions,
  categories,
  defaultToolFilters,
  filterTools,
  tools,
  type ToolFilters as Filters,
} from "@/lib/tools";
import { RollingNumber } from "./ToolVisuals";
export function ToolFilters({
  filters,
  update,
  pending,
  count,
}: {
  filters: Filters;
  update: (f: Partial<Filters>) => void;
  pending: boolean;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState(filters);
  const active = [
    ...(filters.q
      ? [{ key: "q", label: `“${filters.q}”`, clear: () => update({ q: "" }) }]
      : []),
    ...(filters.cat !== "All"
      ? [
          {
            key: "cat",
            label: filters.cat,
            clear: () => update({ cat: "All" }),
          },
        ]
      : []),
    ...(filters.price !== "Any"
      ? [
          {
            key: "price",
            label: filters.price,
            clear: () => update({ price: "Any" }),
          },
        ]
      : []),
    ...filters.best.map((b) => ({
      key: b,
      label: b,
      clear: () => update({ best: filters.best.filter((x) => x !== b) }),
    })),
    ...(filters.rating !== "Any"
      ? [
          {
            key: "rating",
            label: `Rating ${filters.rating}`,
            clear: () => update({ rating: "Any" }),
          },
        ]
      : []),
    ...(filters.open
      ? [
          {
            key: "open",
            label: "Open source",
            clear: () => update({ open: false }),
          },
        ]
      : []),
  ];
  const filterCount =
    Number(filters.price !== "Any") +
    filters.best.length +
    Number(filters.rating !== "Any") +
    Number(filters.open);
  const content = (
    <>
      <div className="space-y-5">
        {[
          {
            title: "Pricing",
            node: (
              <BlobSelect
                options={["Any", "Free", "Freemium", "Paid"]}
                value={draft.price}
                onChange={(price) => setDraft((d) => ({ ...d, price }))}
                group="tool-price"
                fallback="Any"
              />
            ),
          },
          {
            title: "Best for",
            node: (
              <ChipMultiSelect
                options={bestOptions}
                values={draft.best}
                onChange={(best) => setDraft((d) => ({ ...d, best }))}
              />
            ),
          },
          {
            title: "Rating",
            node: (
              <BlobSelect
                options={["Any", "4+", "4.5+"]}
                value={draft.rating}
                onChange={(rating) => setDraft((d) => ({ ...d, rating }))}
                group="tool-rating"
                fallback="Any"
              />
            ),
          },
        ].map((g, i) => (
          <motion.div
            key={g.title}
            initial={{ opacity: 0, y: reduce ? 0 : 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : i * 0.05 }}
          >
            <h3 className="mb-2 text-xs font-medium text-ink-2">{g.title}</h3>
            {g.node}
          </motion.div>
        ))}
        <label className="flex items-center justify-between text-sm text-ink">
          Open source
          <Switch
            aria-label="Open source"
            checked={draft.open}
            onCheckedChange={(openSource) =>
              setDraft((d) => ({ ...d, open: openSource }))
            }
          />
        </label>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
        <Button
          variant="ghost"
          className="text-ink-2"
          onClick={() =>
            setDraft({
              ...defaultToolFilters,
              q: filters.q,
              cat: filters.cat,
              sort: filters.sort,
            })
          }
        >
          Reset
        </Button>
        <Button
          className="bg-ink text-st-surface hover:bg-ink-2"
          onClick={() => {
            update(draft);
            setOpen(false);
          }}
        >
          Show <RollingNumber value={filterTools(draft).length} /> tools
        </Button>
      </div>
    </>
  );
  const openFilters = (v: boolean) => {
    if (v) setDraft(filters);
    setOpen(v);
  };
  return (
    <div className="mb-7">
      <div className="flex min-w-0 flex-wrap gap-2">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <AnimatedSearch
            value={filters.q}
            onChange={(q) => update({ q })}
            label="Search tools"
            pending={pending}
            placeholders={[
              "Search tools, use cases, tags...",
              "Try 'voiceover'",
              "Try 'long documents'",
            ]}
          />
        </div>
        {mobile ? (
          <>
            <Button
              variant="outline"
              className="h-12 rounded-full border-line text-ink"
              onClick={() => openFilters(true)}
            >
              <SlidersHorizontal />
              Filters
              {filterCount > 0 && (
                <span className="rounded-full bg-ink px-1.5 text-[10px] text-st-surface">
                  {filterCount}
                </span>
              )}
            </Button>
            <Dialog open={open} onOpenChange={openFilters}>
              <DialogContent className="tool-filter-sheet max-h-[85dvh] overflow-y-auto border-line bg-st-surface p-5 text-ink">
                <motion.div
                  drag={reduce ? false : "y"}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.5 }}
                  onDragEnd={(_, info) => {
                    if (info.offset.y > 70) setOpen(false);
                  }}
                  className="mx-auto mb-3 h-1 w-12 rounded-full bg-line-strong"
                />
                <DialogTitle>Filter tools</DialogTitle>
                <DialogDescription className="sr-only">
                  Pricing, use case, rating and open source
                </DialogDescription>
                {content}
              </DialogContent>
            </Dialog>
          </>
        ) : (
          <Popover open={open} onOpenChange={openFilters}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-12 rounded-full border-line text-ink"
              >
                <SlidersHorizontal />
                Filters
                {filterCount > 0 && (
                  <motion.span
                    initial={{ scale: 0.5 }}
                    animate={{ scale: 1 }}
                    className="rounded-full bg-ink px-1.5 text-[10px] text-st-surface"
                  >
                    {filterCount}
                  </motion.span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="z-50 w-[420px] border-line bg-st-surface p-5"
            >
              <h2 className="mb-5 font-semibold text-ink">Filter tools</h2>
              {content}
            </PopoverContent>
          </Popover>
        )}
        <Popover open={sortOpen} onOpenChange={setSortOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="h-12 rounded-full border-line text-ink"
            >
              <ArrowDownWideNarrow />
              Sort
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-48 border-line bg-st-surface p-3"
          >
            <BlobSelect
              options={["Featured", "Top rated", "Newest", "A-Z"]}
              value={filters.sort}
              fallback="Featured"
              group="tool-sort"
              onChange={(sort) => {
                update({ sort });
                setSortOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <div className="tool-categories my-4 overflow-x-auto pb-1">
        <div className="w-max min-w-full">
          <BlobSelect
            options={categories}
            value={filters.cat}
            fallback="All"
            group="tool-category"
            onChange={(cat) => {
              update({ cat });
              requestAnimationFrame(() =>
                document
                  .querySelector('.tool-categories [aria-pressed="true"]')
                  ?.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                    behavior: reduce ? "instant" : "smooth",
                  }),
              );
            }}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AnimatePresence>
          {active.map((chip) => (
            <motion.div
              layout
              key={chip.key}
              initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, filter: reduce ? "none" : "blur(4px)" }}
            >
              <Button
                variant="ghost"
                className="h-8 min-h-10 rounded-full bg-ink px-3 text-xs text-st-surface hover:bg-ink-2"
                onClick={chip.clear}
              >
                {chip.label}
                <X className="size-3" />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>
        {active.length >= 2 && (
          <Button
            variant="link"
            className="text-xs text-ink-2"
            onClick={() => update(defaultToolFilters)}
          >
            Clear all
          </Button>
        )}
      </div>
      <AnimatePresence mode="wait">
        <motion.p
          key={`${count}-${filters.q}-${filters.cat}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="mt-4 text-xs text-ink-3"
        >
          Showing {count} of {tools.length} tools
          {filters.q ? ` for '${filters.q}'` : ""}
          {filters.cat !== "All" ? ` in ${filters.cat}` : ""}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
