// Shared class names for the admin pages (StripPals "dark plum" design rules).

export const PRIMARY_GRADIENT = {
  backgroundImage: "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
};

export const cardCls =
  "rounded-3xl bg-white border border-gray-200/70 shadow-[0_8px_30px_rgba(50,20,35,0.06)]";

export const inputCls =
  "w-full h-12 rounded-2xl bg-gray-50 border border-transparent px-4 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:bg-white focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/10";

export const textareaCls =
  "w-full rounded-2xl bg-gray-50 border border-transparent px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:bg-white focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/10";

export const readOnlyCls =
  "w-full h-12 rounded-2xl bg-gray-100 border border-gray-200/70 px-4 text-sm text-gray-600 outline-none";

export const labelCls = "block text-sm font-medium text-gray-700 mb-1.5";

export const primaryBtnCls =
  "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-2xl text-sm text-white font-semibold shadow-md transition hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed";

export const secondaryBtnCls =
  "inline-flex items-center justify-center gap-2 h-11 px-4 rounded-2xl border border-gray-200 bg-white text-sm font-medium text-gray-700 transition hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] disabled:opacity-50 disabled:cursor-not-allowed";

export const dangerBtnCls =
  "inline-flex items-center justify-center gap-2 h-11 px-4 rounded-2xl border border-red-200 bg-white text-sm font-medium text-red-600 transition hover:bg-red-50 hover:border-red-300 disabled:opacity-50 disabled:cursor-not-allowed";

export const iconBtnCls =
  "inline-flex items-center justify-center w-10 h-10 rounded-xl text-gray-500 transition hover:bg-[#8b4b6b]/10 hover:text-[#8b4b6b] disabled:opacity-50";

export const iconDangerBtnCls =
  "inline-flex items-center justify-center w-10 h-10 rounded-xl text-gray-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50";

export const badgeCls = {
  neutral: "bg-gray-100 text-gray-700",
  plum: "bg-[#8b4b6b]/10 text-[#683039]",
  gold: "bg-[#d4a574]/20 text-[#8b653a]",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-700",
};

export const segmentCls = (active) =>
  `inline-flex items-center justify-center h-10 px-4 rounded-xl text-sm font-medium whitespace-nowrap transition ${
    active
      ? "bg-[#683039] text-white shadow-sm"
      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
  }`;
