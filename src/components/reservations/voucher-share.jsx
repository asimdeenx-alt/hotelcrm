"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareButtons } from "@/components/shared/share-buttons";

export function VoucherShare(props) {
  return (
    <div className="flex flex-wrap gap-2">
      <ShareButtons {...props} />
      <Button variant="outline" onClick={() => window.print()}>
        <Printer /> Print
      </Button>
    </div>
  );
}
