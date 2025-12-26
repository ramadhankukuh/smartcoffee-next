"use client";

import React from "react";

export default function MenuList({
  menus,
  onAdd,
}: {
  menus: any[];
  onAdd: (item: any) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {menus.map((item) => (
        <div
          key={item.id}
          className="p-4 bg-white rounded-xl shadow hover:shadow-md transition flex items-center gap-4"
        >
          <div className="w-16 h-16 bg-slate-200 rounded-lg"></div>

          <div className="flex-1">
            <h3 className="font-semibold text-slate-800">{item.name}</h3>
            <p className="text-sm text-slate-500">Rp {item.price.toLocaleString()}</p>
          </div>

          <button
            onClick={() => onAdd(item)}
            className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-2 rounded-lg"
          >
            +
          </button>
        </div>
      ))}
    </div>
  );
}
