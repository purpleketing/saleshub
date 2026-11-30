import Image from "next/image";

/**
 * Full logo (isotype + wordmark). TODO: swap the PNGs for the SVG set once
 * Tarek provides it. The PNGs are 2500 px, so they stay sharp at deck size.
 * Aspect ratio of the trimmed files: color 1797 x 1587, white 2500 x 2208.
 */
/** Isotype only (version C), for places below the full logo's 236 px minimum, like the panel header. */
export function Isotype({ size }: { size: number }) {
  return (
    <Image
      src="/brand/logo-isotype-color.png"
      alt="Purple"
      width={size}
      height={Math.round((size * 1144) / 934)}
      style={{ display: "block", width: size, height: "auto" }}
    />
  );
}

export function Logo({ variant, width }: { variant: "color" | "white"; width: number }) {
  const src = variant === "white" ? "/brand/logo-full-white.png" : "/brand/logo-full-color.png";
  const ratio = variant === "white" ? 2208 / 2500 : 1587 / 1797;
  return (
    <Image
      src={src}
      alt="Purple"
      width={width}
      height={Math.round(width * ratio)}
      priority
      style={{ display: "block", width, height: "auto" }}
    />
  );
}
