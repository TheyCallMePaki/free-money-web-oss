import { cn } from "@/lib/utils";

type DataTableProps = {
  columns: string[];
  rows: Array<Array<string | number>>;
};

export function DataTable({ columns, rows }: DataTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/20">
      <table className="min-w-full divide-y divide-white/10 text-sm">
        <thead className="bg-white/[0.05] text-left text-xs uppercase tracking-wider text-zinc-500">
          <tr>
            {columns.map((column) => (
              <th className="px-4 py-3 font-semibold" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row, rowIndex) => (
            <tr className="bg-zinc-950/35 transition hover:bg-white/[0.045]" key={row.join("-")}>
              {row.map((cell, cellIndex) => (
                <td
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-zinc-300",
                    cellIndex === 0 && "font-semibold text-white",
                  )}
                  key={`${rowIndex}-${cellIndex}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
