import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { documentUrl, isPdf } from "../../lib/documents";

export function InvoiceDocument({ path, name }: { path: string; name: string | null }) {
  const [open, setOpen] = useState(false);
  const title = name ?? "Invoice file";
  const { data: url } = useQuery({
    queryKey: ["documentUrl", path],
    queryFn: () => documentUrl(path),
    enabled: open,
  });
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        View
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-3xl sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {url &&
            (isPdf(path) ? (
              <iframe title={title} src={url} className="h-[70vh] w-full" />
            ) : (
              <img src={url} alt={title} className="max-h-[70vh] w-full object-contain" />
            ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
