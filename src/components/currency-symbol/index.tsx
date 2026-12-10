"use client";

type DirhamWeight =
  | "thin"
  | "extralight"
  | "light"
  | "regular"
  | "medium"
  | "semibold"
  | "bold"
  | "extrabold"
  | "black";

type CurrencySymbolProps = {
  currency?: string | null;
  size?: number | string;
  weight?: DirhamWeight;
  fontsize?: string;
};

export function CurrencySymbol({
  currency,
  size = "1em",
  weight = "regular",
  fontsize
}: CurrencySymbolProps) {
  const raw = (currency ?? "").trim();
  const upper = raw.toUpperCase();
  if (upper === "INR" || upper === "RS" || upper === "RS." || raw === "₹") {
    return <span aria-label="INR" style={{ marginRight: "3px" }}>₹</span>;
  }
  if (!raw || upper === "OMR" || upper === "AED" || raw === "د.إ" || raw === "ر.ع.") {
    return (
      <span
        aria-label="OMR"
        style={{
          marginRight: "3px",
          fontSize: fontsize || size,
          fontWeight: weight === "bold" || weight === "black" || weight === "extrabold" ? 700 : 600,
        }}
      >
        OMR
      </span>
    );
  }
  return <>{currency} </>;
}
