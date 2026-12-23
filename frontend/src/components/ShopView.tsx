"use client";

import { createContext, useContext, useState } from "react";

export type GridView = 2 | 4 | 6;

const ViewContext = createContext<{ view: GridView; setView: (view: GridView) => void }>({ view: 4, setView: () => {} });

export const useShopView = () => useContext(ViewContext);

/** Holds the grid density shared by the shop toolbar and product grid. */
export default function ShopViewProvider({ children }: { children: React.ReactNode }) {
  const [view, setView] = useState<GridView>(4);
  return <ViewContext.Provider value={{ view, setView }}>{children}</ViewContext.Provider>;
}
