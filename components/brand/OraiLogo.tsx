import Image from "next/image";

type OraiLogoProps = {
  className?: string;
  alt?: string;
  priority?: boolean;
};

export function OraiLogo({
  className = "h-8",
  alt = "Orai Service",
  priority = false,
}: OraiLogoProps) {
  return (
    <Image
      src="/orai-logo.png"
      alt={alt}
      width={559}
      height={270}
      unoptimized
      priority={priority}
      className={`w-auto object-contain select-none ${className}`}
    />
  );
}
