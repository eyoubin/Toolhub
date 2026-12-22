"use client";

import * as React from "react";
import { Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DataTable,
  type DataTableDensity,
  type DataTableProps,
} from "./data-table";

/** Client wrapper adding the optional density toggle around DataTable. */
export function DataTableInteractive<T>({
  defaultDensity = "compact",
  ...tableProps
}: Omit<DataTableProps<T>, "density"> & {
  defaultDensity?: DataTableDensity;
}) {
  const [density, setDensity] =
    React.useState<DataTableDensity>(defaultDensity);
  const nextDensity: DataTableDensity =
    density === "compact" ? "comfortable" : "compact";

  return (
    <div>
      <div className="flex justify-end pb-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground"
          aria-label={`Switch table density to ${nextDensity}`}
          aria-pressed={density === "comfortable"}
          onClick={() => setDensity(nextDensity)}
        >
          <Rows3 aria-hidden />
        </Button>
      </div>
      <DataTable {...tableProps} density={density} />
    </div>
  );
}
