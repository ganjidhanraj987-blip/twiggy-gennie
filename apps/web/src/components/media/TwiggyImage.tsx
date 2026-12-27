"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import type { ResolvedFoodVisual } from "@twiggy/shared/image-library";
import { cn } from "../../lib/utils";

export interface TwiggyImageProps {
  visual: ResolvedFoodVisual;
  sizes?: string;
  priority?: boolean;
  fill?: boolean;
  className?: string;
  imageClassName?: string;
  showRepresentativePill?: boolean;
}

/**
 * Production Next.js <Image> wrapper backed by @twiggy/shared imageLibrary.
 * Syncs src whenever visual.src changes so dynamic hero banners & cards never stick on stale placeholders.
 */
export function TwiggyImage({
  visual,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
  priority = false,
  fill = false,
  className,
  imageClassName,
  showRepresentativePill = false,
}: TwiggyImageProps) {
  const [src, setSrc] = useState(visual.src);

  useEffect(() => {
    setSrc(visual.src);
  }, [visual.src]);

  useEffect(() => {
    setSrc(visual.src);
  }, [visual.src]);

  useEffect(() => {
    setSrc(visual.src);
  }, [visual.src]);

  const isSvg = src.endsWith(".svg");

  return (
    <div className={cn("relative overflow-hidden bg-twiggy-navy/10", className)}>
      {fill ? (
        <Image
          src={src}
          alt={visual.altText}
          fill
          sizes={sizes}
          priority={priority}
          placeholder={isSvg ? "empty" : "blur"}
          blurDataURL={isSvg ? undefined : visual.blurDataURL}
          unoptimized={isSvg}
          onError={() => {
            if (src !== visual.fallbackSrc) setSrc(visual.fallbackSrc);
          }}
          className={cn("object-cover transition-transform duration-300", imageClassName)}
        />
      ) : (
        <Image
          src={src}
          alt={visual.altText}
          width={visual.width}
          height={visual.height}
          sizes={sizes}
          priority={priority}
          placeholder={isSvg ? "empty" : "blur"}
          blurDataURL={isSvg ? undefined : visual.blurDataURL}
          unoptimized={isSvg}
          onError={() => {
            if (src !== visual.fallbackSrc) setSrc(visual.fallbackSrc);
          }}
          className={cn(
            "h-full w-full object-cover transition-transform duration-300",
            imageClassName,
          )}
        />
      )}

      {showRepresentativePill && visual.isRepresentativePhotography && (
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-medium text-white/90 backdrop-blur-sm">
          Representative photo
        </span>
      )}
    </div>
  );
}
