import { money } from "../../lib/format";
import { CATEGORIES } from "../../lib/categories";

const PANEL = {
  bg: "var(--color-ink)",
  text: "var(--color-paper)",
  muted: "#9DADC2", // 6.3:1 on the panel
  rule: "#33466A",
};
// One tone per category (in CATEGORIES order), so a category keeps its color
// when another one overtakes it in the ranking.
const TONES = ["#F5F7F3", "#CBD5E1", "#9DADC2", "#7C90AD", "#5F7599"];
const toneFor = (category: string) => {
  const i = (CATEGORIES as readonly string[]).indexOf(category);
  return TONES[i < 0 ? TONES.length - 1 : Math.min(i, TONES.length - 1)];
};

type Row = { category: string; total: number };

export default function CategoryBars({
  rows,
  filtered = false,
}: {
  rows: Row[];
  filtered?: boolean; // a date range is applied
}) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.total), 1);

  const total = rows.reduce((a, r) => a + r.total, 0);
  const sum = total || 1; // avoids dividing by zero
  const share = (n: number) => {
    const pct = (n / sum) * 100;
    return pct > 0 && pct < 0.1 ? "<0.1%" : `${pct.toFixed(1)}%`;
  };

  return (
    <>
      <div className="lg:hidden">{list()}</div>

      <section
        aria-labelledby="category-heading-lg"
        className="hidden lg:block"
        style={{
          borderRadius: 4,
          backgroundColor: PANEL.bg,
          color: PANEL.text,
          padding: "22px 28px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <h3
            id="category-heading-lg"
            style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 600,
              color: PANEL.muted,
            }}
          >
            By category
          </h3>
          <p style={{ margin: 0, textAlign: "right" }}>
            <span style={{ marginRight: 12, fontSize: 14, color: PANEL.muted }}>
              {filtered ? "Total in this range" : "Total, all time"}
            </span>
            <span
              style={{
                fontSize: 26,
                lineHeight: 1.1,
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                fontVariationSettings: '"wdth" 80',
              }}
            >
              {money(total)}
            </span>
          </p>
        </div>

        {/* The strip: each category's share of all spending, side by side. */}
        <div
          aria-hidden="true"
          style={{ display: "flex", height: 12, gap: 2, marginTop: 16 }}
        >
          {rows.map((r, i) => (
            <span
              key={r.category}
              style={{
                display: "block",
                height: "100%",
                minWidth: 3,
                flex: `${Math.max(r.total, sum * 0.004)} 1 0px`,
                backgroundColor: toneFor(r.category),
                borderTopLeftRadius: i === 0 ? 2 : 0,
                borderBottomLeftRadius: i === 0 ? 2 : 0,
                borderTopRightRadius: i === rows.length - 1 ? 2 : 0,
                borderBottomRightRadius: i === rows.length - 1 ? 2 : 0,
              }}
            />
          ))}
        </div>

        <ul style={{ listStyle: "none", margin: "16px 0 0", padding: 0 }}>
          {rows.map((r, i) => (
            <li
              key={r.category}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) 5rem 10rem",
                alignItems: "center",
                columnGap: 16,
                borderTop: `1px solid ${PANEL.rule}`,
                padding: "9px 0",
                fontWeight: i === 0 ? 600 : 400,
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  minWidth: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    flexShrink: 0,
                    borderRadius: 2,
                    backgroundColor: toneFor(r.category),
                  }}
                />
                <span
                  title={r.category}
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {r.category}
                </span>
              </span>
              <span
                style={{
                  textAlign: "right",
                  fontWeight: 400,
                  fontVariantNumeric: "tabular-nums",
                  color: PANEL.muted,
                }}
              >
                {share(r.total)}
              </span>
              <span
                style={{
                  textAlign: "right",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {money(r.total)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );

  function list() {
    return (
      <section aria-labelledby="category-heading">
        <h3 id="category-heading" className="text-base font-semibold">
          By category
        </h3>
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li
              key={r.category}
              className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-x-4 sm:grid-cols-[10rem_1fr_auto]"
            >
              <span className="truncate" title={r.category}>
                {r.category}
              </span>
              <span
                aria-hidden="true"
                className="block h-1.5 rounded-[2px] bg-rule"
              >
                <span
                  className="block h-full rounded-[2px] bg-ink"
                  style={{ width: `${Math.max((r.total / max) * 100, 2)}%` }}
                />
              </span>
              <span className="text-right tabular-nums">{money(r.total)}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }
}
