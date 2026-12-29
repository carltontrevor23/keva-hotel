import Parallax from "./Parallax";

// An image that parallaxes inside a fixed-aspect frame. The frame clips
// (overflow-hidden); the image is oversized (140%) and centered with a
// transform-based -translate-y-1/2 (height-relative, unlike margin-% which is
// width-relative) so the bounded ±range/2 travel always stays covered.

export default function ParallaxImage({
  src,
  alt,
  className = "",
  imgClassName = "",
  range = 60,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  range?: number;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Parallax range={range} className="absolute inset-0">
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={`absolute top-1/2 left-0 w-full h-[140%] -translate-y-1/2 object-cover ${imgClassName}`}
        />
      </Parallax>
    </div>
  );
}
