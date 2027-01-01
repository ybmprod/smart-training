import Image from "next/image";

// The Tertiary Education Service Council crest is the primary identity mark.
// Rendered inside a white circular medallion so it stays legible in both themes.
export function BrandMark({ size = 42 }: { size?: number }) {
  return (
    <span
      className="oj-brand-mark"
      aria-hidden="true"
      style={{ width: size, height: size }}
    >
      <Image
        src="/brand/smart-ojet-tertiary-education.png"
        alt=""
        width={size}
        height={size}
        sizes={`${size}px`}
      />
    </span>
  );
}
