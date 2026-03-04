import Image from "next/image";
import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small square product image with a placeholder icon when there is none. */
export function ProductThumb({
  src,
  alt,
  size,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  size: number;
  className?: string;
}) {
  return (
    <div
      className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image src={src} alt={alt} fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Package className="h-1/2 w-1/2 max-h-5 max-w-5 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
