import { CURRENCY, moneyCompact } from "../../lib/format";
import { C } from "../../lib/theme";
import { EARLY_DAYS, type Tone } from "../../lib/pace";

type Props = {
  daily: number[]; // spending per day, index 0 = day 1, length = days in month
  day: number; // today (1-based)
  daysInMonth: number;
  budget: number | null;
  tone: Tone;
  label: string; // accessible description of the chart
};

type Variant = {
  w: number;
  h: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  font: number;
  tickEvery: number;
  className: string;
  // Large-screen version only: tight axis, today marker, over-budget shading, empty message.
  enhanced?: boolean;
};

const DESKTOP: Variant = {
  // The viewBox is scaled to the container, so the font is chosen to stay >= 11px
  // on screen at the narrowest width this variant is shown (640px: scale ~0.69).
  w: 860,
  h: 300,
  padL: 68,
  padR: 100,
  padT: 18,
  padB: 40,
  font: 16,
  tickEvery: 5,
  // Shown from 640px up to 1023px. From 1024px the WIDE variant takes over.
  className: "hidden sm:block lg:hidden h-auto w-full",
};

// Shown from 1024px up, in the right-hand column of the two-column hero.
const WIDE: Variant = {
  // At 1024px the chart column is ~540px wide (scale ~0.84), so 14px stays >= 11px.
  w: 640,
  h: 320,
  padL: 64,
  padR: 92,
  padT: 28,
  padB: 38,
  font: 14,
  tickEvery: 5,
  className: "hidden lg:block h-auto w-full",
  enhanced: true,
};

const MOBILE: Variant = {
  // 288px wide at 320px screens (scale ~0.96). Capped at 330px so labels never balloon on big phones.
  w: 300,
  h: 200,
  padL: 54,
  padR: 76,
  padT: 14,
  padB: 36,
  font: 13,
  tickEvery: 10,
  className: "block sm:hidden h-auto w-full max-w-[330px]",
};

// Draw the spent line left to right once on load. Skipped for reduced motion.
const CSS = `@keyframes pace-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.pace-draw{stroke-dasharray:1;animation:pace-draw 700ms ease-out both}
@media (prefers-reduced-motion:reduce){.pace-draw{animation:none}}`;

/** Smallest "round" step so that four steps cover the top value with a little headroom. */
function niceStep(maxVal: number): number {
  const target = (maxVal * 1.08) / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(target)));
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (m * pow >= target) return m * pow;
  }
  return 10 * pow;
}

/**
 * Axis for the wide chart: the smallest round step that covers the data (plus 8% headroom)
 * in at most five intervals, so a ₱1,000 budget gets an axis to ₱1,250, not ₱2,000.
 */
function niceScale(
  top: number,
  maxIntervals = 5,
): { step: number; yMax: number } {
  const need = top * 1.08;
  const base = Math.pow(10, Math.floor(Math.log10(need / maxIntervals)));
  for (const p of [base, base * 10]) {
    for (const m of [1, 2, 2.5, 5]) {
      const step = m * p;
      const n = Math.ceil(need / step - 1e-9);
      if (n <= maxIntervals) {
        const intervals = Math.max(n, 2);
        return { step, yMax: step * intervals };
      }
    }
  }
  const step = base * 10;
  return { step, yMax: step * maxIntervals };
}

/** Axis label for the wide chart: ₱250, ₱1k, ₱1.25k (never rounds 1,250 up to 1.3k). */
function tickLabel(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${CURRENCY}${Number.isInteger(k) ? k : parseFloat(k.toFixed(2))}k`;
  }
  return `${CURRENCY}${Math.round(n)}`;
}

const f = (n: number) => n.toFixed(1);

function Chart({
  v,
  daily,
  day,
  daysInMonth,
  budget,
  tone,
  label,
}: Props & { v: Variant }) {
  const cum: number[] = [];
  let run = 0;
  for (let i = 0; i < day; i++) {
    run += daily[i] ?? 0;
    cum.push(run);
  }
  const spent = run;

  const showProjection = day > EARLY_DAYS && day < daysInMonth && spent > 0;
  const projected = showProjection ? (spent / day) * daysInMonth : spent;

  const top = Math.max(
    budget ?? 0,
    spent,
    showProjection ? projected : 0,
    v.enhanced ? 100 : 1,
  );
  const scale = v.enhanced ? niceScale(top) : null;
  const step = scale ? scale.step : niceStep(top);
  const yMax = scale ? scale.yMax : step * 4;
  const empty = Boolean(v.enhanced) && spent === 0;

  const plotW = v.w - v.padL - v.padR;
  const plotH = v.h - v.padT - v.padB;
  const x = (d: number) => v.padL + (d / daysInMonth) * plotW;
  const y = (val: number) => v.padT + (1 - val / yMax) * plotH;

  const projColor =
    tone === "over" ? C.crimson : tone === "warn" ? C.amber : C.slate;

  const spentD = [
    `M ${f(x(0))} ${f(y(0))}`,
    ...cum.map((val, i) => `L ${f(x(i + 1))} ${f(y(val))}`),
  ].join(" ");

  const yTicks = Array.from(
    { length: Math.round(yMax / step) + 1 },
    (_, i) => i * step,
  );
  const xTicks: number[] = [1];
  for (let d = v.tickEvery; d <= daysInMonth; d += v.tickEvery) xTicks.push(d);

  // Direct labels on the right edge instead of a legend; nudge apart if they collide.
  const rightLabels: { text: string; y: number; fill: string }[] = [];
  if (budget != null)
    rightLabels.push({ text: "budget", y: y(budget), fill: C.slate });
  if (showProjection)
    rightLabels.push({ text: "projected", y: y(projected), fill: C.ink });
  rightLabels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < rightLabels.length; i++) {
    const minY = rightLabels[i - 1].y + v.font + 4;
    if (rightLabels[i].y < minY) rightLabels[i].y = minY;
  }

  // Wide chart only: shade the part of the month that is (or is projected to be) over budget.
  let shade: { points: string; color: string } | null = null;
  if (v.enhanced && budget != null && spent > 0) {
    const pts: [number, number][] = [];
    if (spent > budget) {
      // Already over: between the spent line and the budget line, from where it crossed.
      const k = cum.findIndex((c) => c > budget);
      const prev = k === 0 ? 0 : cum[k - 1];
      const t = (budget - prev) / (cum[k] - prev);
      pts.push([x(k + t), y(budget)]);
      for (let i = k; i < cum.length; i++) pts.push([x(i + 1), y(cum[i])]);
      pts.push([x(day), y(budget)]);
      shade = { points: "", color: C.crimson };
    } else if (showProjection && projected > budget) {
      // Heading over: between the projection and the budget line, from where it crosses.
      const t = (budget - spent) / (projected - spent);
      pts.push([x(day + t * (daysInMonth - day)), y(budget)]);
      pts.push([x(daysInMonth), y(projected)]);
      pts.push([x(daysInMonth), y(budget)]);
      shade = { points: "", color: C.amber };
    }
    if (shade)
      shade.points = pts.map(([px, py]) => `${f(px)},${f(py)}`).join(" ");
  }

  const spentLabelY =
    y(spent) - 10 < v.padT + v.font ? y(spent) + v.font + 8 : y(spent) - 10;

  return (
    <svg
      viewBox={`0 0 ${v.w} ${v.h}`}
      role="img"
      aria-label={label}
      className={v.className}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {yTicks.map((t) => (
        <g key={t}>
          <line
            x1={v.padL}
            x2={v.w - v.padR}
            y1={y(t)}
            y2={y(t)}
            stroke={C.rule}
            strokeWidth={1}
          />
          <text
            x={v.padL - 8}
            y={y(t) + 4}
            textAnchor="end"
            fontSize={v.font}
            fill={C.slate}
          >
            {v.enhanced ? tickLabel(t) : moneyCompact(t)}
          </text>
        </g>
      ))}

      {xTicks.map((d) => (
        <text
          key={d}
          x={x(d)}
          y={v.h - v.padB + v.font + 8}
          textAnchor="middle"
          fontSize={v.font}
          fill={C.slate}
        >
          {d}
        </text>
      ))}

      {shade && (
        <polygon points={shade.points} fill={shade.color} fillOpacity={0.16} />
      )}

      {budget != null && (
        <line
          x1={x(0)}
          x2={x(daysInMonth)}
          y1={y(budget)}
          y2={y(budget)}
          stroke={C.slate}
          strokeWidth={2}
          strokeDasharray="1 5"
          strokeLinecap="round"
        />
      )}

      {v.enhanced && (
        <>
          <line
            x1={x(day)}
            x2={x(day)}
            y1={y(0)}
            y2={y(yMax)}
            stroke={C.slate}
            strokeOpacity={0.55}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <text
            x={x(day)}
            y={v.padT - 9}
            textAnchor="middle"
            fontSize={v.font}
            fill={C.slate}
          >
            today
          </text>
        </>
      )}

      {empty && (
        <text
          x={(x(0) + x(daysInMonth)) / 2}
          y={y((budget ?? yMax) * 0.45)}
          textAnchor="middle"
          fontSize={v.font + 2}
          fill={C.slate}
          stroke={C.paper}
          strokeWidth={6}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          No spending yet this month
        </text>
      )}

      {showProjection && (
        <>
          <line
            x1={x(day)}
            y1={y(spent)}
            x2={x(daysInMonth)}
            y2={y(projected)}
            stroke={projColor}
            strokeWidth={2.5}
            strokeDasharray="8 5"
          />
          <circle
            cx={x(daysInMonth)}
            cy={y(projected)}
            r={3.5}
            fill={projColor}
          />
        </>
      )}

      {!empty && (
        <>
          <path
            d={spentD}
            fill="none"
            stroke={C.ink}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            pathLength={1}
            className="pace-draw"
          />
          <circle
            cx={x(day)}
            cy={y(spent)}
            r={4.5}
            fill={C.ink}
            stroke={C.paper}
            strokeWidth={2}
          />
          <text
            x={x(day) - 8}
            y={spentLabelY}
            textAnchor="end"
            fontSize={v.font}
            fill={C.ink}
          >
            spent
          </text>
        </>
      )}

      {rightLabels.map((l) => (
        <text
          key={l.text}
          x={v.w - v.padR + 8}
          y={l.y + 4}
          fontSize={v.font}
          fill={l.fill}
        >
          {l.text}
        </text>
      ))}
    </svg>
  );
}

export default function PaceChart(props: Props) {
  return (
    <>
      <style>{CSS}</style>
      <Chart {...props} v={DESKTOP} />
      <Chart {...props} v={MOBILE} />
      <Chart {...props} v={WIDE} />
    </>
  );
}
