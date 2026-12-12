// lib/i18n/data-labels.ts
export const DATA_LABELS = {
  en: {
    roles: { owner: "Owner", manager: "Manager", kitchen: "Kitchen", waiter: "Waiter" },
    weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    weekdaysLong: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    dayparts: [
      { label: "Breakfast", hours: "6–10 AM" },
      { label: "Lunch", hours: "11 AM–2 PM" },
      { label: "Afternoon", hours: "2–5 PM" },
      { label: "Dinner", hours: "5–9 PM" },
      { label: "Late Night", hours: "9 PM–1 AM" },
    ],
    permissions: { /* ... */ },
  },
  ar: {
    roles: { owner: "المالك", manager: "المدير", kitchen: "المطبخ", waiter: "النادل" },
    weekdays: ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"],
    weekdaysLong: ["الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"],
    dayparts: [
      { label: "الفطور", hours: "٦–١٠ صباحاً" },
      { label: "الغداء", hours: "١١ صباحاً–٢ ظهراً" },
      { label: "بعد الظهر", hours: "٢–٥ مساءً" },
      { label: "العشاء", hours: "٥–٩ مساءً" },
      { label: "وقت متأخر", hours: "٩ مساءً–١ صباحاً" },
    ],
    permissions: { /* ... */ },
  },
};

export function getDataLabel(locale: "en" | "ar") {
  return DATA_LABELS[locale] ?? DATA_LABELS.en;
}