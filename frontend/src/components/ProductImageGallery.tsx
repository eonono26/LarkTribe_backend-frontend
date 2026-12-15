"use client";

import { useEffect, useState } from "react";
import { mediaUrl } from "@/lib/api";
import { DEFAULT_PRODUCT_GALLERY, defaultProductImage } from "@/lib/default-images";
import { TintDefs, tintStyle } from "@/components/ColorTint";

interface Props {
  images: Array<{
    id: number;
    image: string;
    alt_text: string;
    order: number;
  }>;
  productName: string;
  discountPercent?: number;
  productId: number | string;
  /** Colour NAME to recolour the photo to (one upload, many colours); null = as uploaded. */
  tint?: string | null;
}

export default function ProductImageGallery({
  images,
  productName,
  discountPercent,
  tint,
}: Props) {
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const galleryImages: Array<{ id: number; image: string; alt_text: string; order: number }> = images?.length
    ? images
    : productName.toLowerCase().includes("coat")
      ? [...DEFAULT_PRODUCT_GALLERY]
      : [{ id: 0, image: defaultProductImage(productName), alt_text: productName, order: 0 }];

  const imageKey = galleryImages.map((i) => i.id).join(",");

  useEffect(() => {
    setIdx((prev) => (prev >= galleryImages.length ? 0 : prev));
  }, [imageKey, galleryImages.length]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);

      if (e.key === "ArrowRight") {
        setIdx((current) => (current + 1) % galleryImages.length);
      }

      if (e.key === "ArrowLeft") {
        setIdx(
          (current) => (current - 1 + galleryImages.length) % galleryImages.length
        );
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, galleryImages.length]);

  const many = galleryImages.length > 1;

  const previous = (e?: React.MouseEvent) => {
    e?.stopPropagation();

    setIdx(
      (current) => (current - 1 + galleryImages.length) % galleryImages.length
    );
  };

  const next = (e?: React.MouseEvent) => {
    e?.stopPropagation();

    setIdx((current) => (current + 1) % galleryImages.length);
  };

  return (
    <>
      <TintDefs color={tint} />
      <div className="w-full">
        {/* Main image */}
        <div
          className="group relative w-full bg-white overflow-hidden cursor-zoom-in"
          onClick={() => setOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          aria-label={`View ${productName}`}
        >
          <div className="relative aspect-[4/5] w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={galleryImages[idx].id}
              src={failedImages.includes(mediaUrl(galleryImages[idx].image)) ? defaultProductImage(productName) : mediaUrl(galleryImages[idx].image)}
              onError={() => setFailedImages((current) => current.includes(mediaUrl(galleryImages[idx].image)) ? current : [...current, mediaUrl(galleryImages[idx].image)])}
              style={tintStyle(tint)}
              alt={galleryImages[idx].alt_text || productName}
              className="absolute inset-0 h-full w-full object-contain p-4 transition-transform duration-700 group-hover:scale-[1.015] sm:p-6"
            />
          </div>

          {discountPercent ? (
            <span className="absolute top-5 left-5 bg-black text-white px-3 py-1.5 text-[10px] tracking-[0.18em] uppercase">
              -{discountPercent}%
            </span>
          ) : null}

          {/* Previous */}
          {many && (
            <button
              type="button"
              onClick={previous}
              aria-label="Previous image"
              className="
                absolute left-4 top-1/2 -translate-y-1/2
                w-10 h-10
                flex items-center justify-center
                bg-white/90
                z-10
                opacity-100 md:opacity-0
                md:group-hover:opacity-100
                transition-opacity duration-300
                hover:bg-white
              "
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              >
                <path
                  d="M15 19l-7-7 7-7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* Next */}
          {many && (
            <button
              type="button"
              onClick={next}
              aria-label="Next image"
              className="
                absolute right-4 top-1/2 -translate-y-1/2
                w-10 h-10
                flex items-center justify-center
                bg-white/90
                z-10
                opacity-100 md:opacity-0
                md:group-hover:opacity-100
                transition-opacity duration-300
                hover:bg-white
              "
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              >
                <path
                  d="M9 5l7 7-7 7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* Image counter */}
          {many && (
            <div
              className="
                absolute bottom-4 right-4
                bg-white/90
                px-3 py-1.5
                text-[10px]
                tracking-widest
              "
            >
              {String(idx + 1).padStart(2, "0")} /{" "}
              {String(galleryImages.length).padStart(2, "0")}
            </div>
          )}
        </div>

        {/* Thumbnails */}
        {many && (
          <div className="grid grid-cols-4 gap-2 mt-2">
            {galleryImages.map((image, i) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`View image ${i + 1}`}
                className={`
                  relative aspect-square overflow-hidden
                  bg-white
                  transition-opacity
                  ${
                    i === idx
                      ? "opacity-100 ring-1 ring-inset ring-black"
                      : "opacity-65 hover:opacity-100"
                  }
                `}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={failedImages.includes(mediaUrl(image.image)) ? (DEFAULT_PRODUCT_GALLERY[images.indexOf(image)]?.image || DEFAULT_PRODUCT_IMAGE) : mediaUrl(image.image)}
                  onError={() => setFailedImages((current) => current.includes(mediaUrl(image.image)) ? current : [...current, mediaUrl(image.image)])}
                  style={tintStyle(tint)}
                  alt=""
                  className="absolute inset-0 h-full w-full object-contain p-1"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen gallery */}
      {open && (
        <div
          className="fixed inset-0 z-[100] bg-white"
          onClick={() => setOpen(false)}
        >
          {/* Close */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            aria-label="Close"
            className="
              absolute top-5 right-5 z-30
              w-10 h-10
              border border-stone-300
              flex items-center justify-center
              hover:bg-white
            "
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            >
              <path
                d="M6 6l12 12M18 6L6 18"
                strokeLinecap="round"
              />
            </svg>
          </button>

          {/* Main fullscreen image */}
          <div
            className="absolute inset-0 flex items-center justify-center p-6 md:p-12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full h-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={failedImages.includes(mediaUrl(galleryImages[idx].image)) ? DEFAULT_PRODUCT_IMAGE : mediaUrl(galleryImages[idx].image)}
                onError={() => setFailedImages((current) => current.includes(mediaUrl(galleryImages[idx].image)) ? current : [...current, mediaUrl(galleryImages[idx].image)])}
                style={tintStyle(tint)}
                alt={galleryImages[idx].alt_text || productName}
                className="absolute inset-0 h-full w-full object-contain"
              />
            </div>
          </div>

          {/* Previous */}
          {many && (
            <button
              type="button"
              onClick={previous}
              className="
                absolute left-5 md:left-10 top-1/2
                -translate-y-1/2
                z-20
                w-12 h-12
                border border-stone-300
                bg-white/90
                flex items-center justify-center
                hover:bg-white
              "
              aria-label="Previous image"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              >
                <path
                  d="M15 19l-7-7 7-7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* Next */}
          {many && (
            <button
              type="button"
              onClick={next}
              className="
                absolute right-5 md:right-10 top-1/2
                -translate-y-1/2
                z-20
                w-12 h-12
                border border-stone-300
                bg-white/90
                flex items-center justify-center
                hover:bg-white
              "
              aria-label="Next image"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              >
                <path
                  d="M9 5l7 7-7 7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* Bottom thumbnails */}
          {many && (
            <div
              className="
                absolute bottom-5 left-1/2
                -translate-x-1/2
                z-20
                flex gap-2
              "
              onClick={(e) => e.stopPropagation()}
            >
              {galleryImages.map((image, i) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={`
                    relative
                    w-14 h-14
                    overflow-hidden
                    border
                    ${
                      i === idx
                        ? "border-black"
                        : "border-transparent opacity-50 hover:opacity-100"
                    }
                  `}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={failedImages.includes(mediaUrl(image.image)) ? defaultProductImage(productName) : mediaUrl(image.image)}
                    onError={() => setFailedImages((current) => current.includes(mediaUrl(image.image)) ? current : [...current, mediaUrl(image.image)])}
                    style={tintStyle(tint)}
                    alt=""
                    className="absolute inset-0 h-full w-full object-contain p-1"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}