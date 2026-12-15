export const BRANDS = {
  bnt: {
    id: "bnt",
    name: "BNT",
    phoneDisplay: "(754) 283-6044",
    phoneTel: "+17542836044",
  },
  multiven: {
    id: "multiven",
    name: "Multiven",
    phoneDisplay: "(786) 464-8163",
    phoneTel: "+17864648163",
  },
} as const;

export type BrandId = keyof typeof BRANDS;

export function isBrand(value: string): value is BrandId {
  return value === "bnt" || value === "multiven";
}

export const PLACEHOLDER_ADDRESS =
  "[Dueño: escribe aquí la dirección de devolución. Esto todavía no es una dirección real.]";

export const PLACEHOLDER_POLICY =
  "[Dueño: reemplaza este texto en Ajustes. Todavía no es la política de cambios.]";

export const PLACEHOLDER_SIZING =
  "[Dueño: pega aquí la guía de tallas. Este recuadro es un marcador, no una guía real.]";

export const PLACEHOLDER_HOW =
  "[Dueño: explica aquí cómo funciona un cambio de talla. Este texto es un marcador.]";

export const PLACEHOLDER_TIMELINE =
  "[Dueño: escribe los plazos del cambio. Este texto es un marcador.]";

export const DEFAULT_SIZES = ["S", "M", "L", "XL", "XXL"];
