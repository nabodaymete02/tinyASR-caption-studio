/** The looks that several screens share. */
const button =
  "inline-flex cursor-pointer items-center justify-center rounded-xl px-5 py-2.5 font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50";

export const primaryButton = `${button} bg-indigo-600 text-white shadow-sm enabled:hover:bg-indigo-700`;
export const quietButton = `${button} border border-slate-300 enabled:hover:bg-slate-100 dark:border-slate-700 dark:enabled:hover:bg-slate-800`;
export const card =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";
export const quietText = "text-slate-600 dark:text-slate-400";
