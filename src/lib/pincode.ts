export const PINCODE = /^[1-9][0-9]{5}$/;

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

export interface Place {
  district: string;
  /** One of INDIAN_STATES, or empty when the name isn't known. */
  state: string;
}

/** The post office still uses older names for some states. */
const RENAMED: Record<string, string> = {
  "andaman and nicobar": "Andaman and Nicobar Islands",
  chattisgarh: "Chhattisgarh",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  "new delhi": "Delhi",
  orissa: "Odisha",
  pondicherry: "Puducherry",
  uttaranchal: "Uttarakhand",
};

function stateName(state: string, district: string) {
  if (/^(leh|kargil)/i.test(district)) return "Ladakh";
  const name = state.trim().toLowerCase().replace(/\s*&\s*/g, " and ");
  return RENAMED[name] ?? INDIAN_STATES.find((s) => s.toLowerCase() === name) ?? "";
}

/** The place most post offices of a PIN code belong to; a few codes reach across a border. */
export function placeOf(offices: { District: string; State: string }[]): Place | null {
  const count = new Map<string, { place: Place; n: number }>();
  for (const o of offices) {
    const place = { district: o.District.trim(), state: stateName(o.State, o.District.trim()) };
    if (!place.district) continue;
    const key = `${place.district}|${place.state}`;
    count.set(key, { place, n: (count.get(key)?.n ?? 0) + 1 });
  }
  return [...count.values()].sort((a, b) => b.n - a.n)[0]?.place ?? null;
}
