import { cn } from "../cn";

/**
 * DataTable — the comp's table: mono uppercase header, hairline rows,
 * 13.5px body, right-aligned tabular numerals. Columns come from the API
 * payload; cells render as text or pre-rendered nodes (StatusPill, Money).
 */
export interface TableColumn {
  key: string;
  title: string;
  align?: "left" | "right";
}

export function DataTable({
  columns,
  rows,
  className,
  empty,
}: {
  columns: readonly TableColumn[];
  rows: readonly unknown[];
  className?: string;
  empty?: React.ReactNode;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <div className={cn("min-w-0 overflow-x-auto rounded-[var(--radius-sm)] border border-border", className)}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  "bg-paper-50 px-3 py-3 text-[13px] font-medium text-muted",
                  c.align === "right" ? "text-right" : "text-left",
                )}
              >
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-paper-200 transition-colors hover:bg-paper-50">
              {columns.map((c) => {
                const cell = (row as Record<string, unknown>)[c.key];
                return (
                  <td
                    key={c.key}
                    className={cn(
                      "px-3 py-3 text-[13px] text-ink-950",
                      c.align === "right" ? "text-right font-semibold tabular-nums" : "text-left",
                    )}
                  >
                    {cell == null ? "" : (cell as React.ReactNode)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
