/** Works out Indian states and cities from delivery places as customers type them. */

/** Every state and union territory: code, name, and its square on the grid map (column, row). */
export const STATES: [code: string, name: string, col: number, row: number][] = [
  ["JK", "Jammu & Kashmir", 2, 1], ["LA", "Ladakh", 3, 1],
  ["PB", "Punjab", 1, 2], ["CH", "Chandigarh", 2, 2], ["HP", "Himachal Pradesh", 3, 2], ["UK", "Uttarakhand", 4, 2],
  ["RJ", "Rajasthan", 1, 3], ["HR", "Haryana", 2, 3], ["DL", "Delhi", 3, 3], ["UP", "Uttar Pradesh", 4, 3], ["BR", "Bihar", 5, 3], ["SK", "Sikkim", 6, 3], ["AS", "Assam", 7, 3], ["AR", "Arunachal Pradesh", 8, 3],
  ["GJ", "Gujarat", 1, 4], ["MP", "Madhya Pradesh", 2, 4], ["CG", "Chhattisgarh", 3, 4], ["JH", "Jharkhand", 4, 4], ["WB", "West Bengal", 5, 4], ["ML", "Meghalaya", 6, 4], ["MN", "Manipur", 7, 4], ["NL", "Nagaland", 8, 4],
  ["DN", "Dadra, Nagar Haveli, Daman & Diu", 1, 5], ["MH", "Maharashtra", 2, 5], ["TG", "Telangana", 3, 5], ["OD", "Odisha", 4, 5], ["TR", "Tripura", 6, 5], ["MZ", "Mizoram", 7, 5],
  ["GA", "Goa", 1, 6], ["KA", "Karnataka", 2, 6], ["AP", "Andhra Pradesh", 3, 6],
  ["LD", "Lakshadweep", 1, 7], ["KL", "Kerala", 2, 7], ["TN", "Tamil Nadu", 3, 7], ["PY", "Puducherry", 4, 7], ["AN", "Andaman & Nicobar", 6, 7],
];

const STATE_WORDS: Record<string, string> = {
  JK: "jammu and kashmir|jammu & kashmir|kashmir", LA: "ladakh", PB: "punjab", HP: "himachal pradesh|himachal", UK: "uttarakhand|uttaranchal", RJ: "rajasthan", HR: "haryana",
  UP: "uttar pradesh", BR: "bihar", SK: "sikkim", AS: "assam", AR: "arunachal pradesh|arunachal", GJ: "gujarat", MP: "madhya pradesh", CG: "chhattisgarh|chattisgarh", JH: "jharkhand",
  WB: "west bengal", ML: "meghalaya", MN: "manipur", NL: "nagaland", DN: "dadra|nagar haveli", MH: "maharashtra", TG: "telangana", OD: "odisha|orissa", TR: "tripura", MZ: "mizoram",
  GA: "goa", KA: "karnataka", AP: "andhra pradesh|andhra", LD: "lakshadweep", KL: "kerala", TN: "tamil nadu|tamilnadu", PY: "puducherry|pondicherry", AN: "andaman|nicobar",
};

/** Cities by state; other spellings follow the usual name after "=". */
const CITIES: Record<string, string> = {
  JK: "Srinagar,Jammu,Gulmarg", LA: "Leh,Kargil", PB: "Ludhiana,Amritsar,Jalandhar,Patiala,Mohali,Bathinda", CH: "Chandigarh", HP: "Shimla=Simla,Manali,Dharamshala=Dharamsala,Solan,Kullu",
  UK: "Dehradun,Haridwar,Rishikesh,Nainital,Mussoorie", RJ: "Jaipur,Jodhpur,Udaipur,Kota,Ajmer,Bikaner,Jaisalmer,Pushkar", HR: "Gurugram=Gurgaon,Faridabad,Panipat,Karnal,Ambala,Sonipat,Panchkula,Manesar",
  DL: "Delhi=New Delhi", UP: "Noida,Greater Noida,Ghaziabad,Lucknow,Kanpur,Agra,Varanasi=Banaras=Benares,Prayagraj=Allahabad,Meerut,Bareilly,Aligarh,Gorakhpur,Moradabad,Mathura,Ayodhya", BR: "Patna,Gaya,Bhagalpur,Muzaffarpur",
  SK: "Gangtok", AS: "Guwahati,Dibrugarh,Silchar,Jorhat", AR: "Itanagar,Tawang", GJ: "Ahmedabad=Amdavad,Surat,Vadodara=Baroda,Rajkot,Gandhinagar,Bhavnagar,Jamnagar,Vapi,Bhuj",
  MP: "Bhopal,Indore,Jabalpur,Gwalior,Ujjain", CG: "Raipur,Bhilai,Bilaspur", JH: "Ranchi,Jamshedpur,Dhanbad,Bokaro", WB: "Kolkata=Calcutta,Howrah,Siliguri,Durgapur,Asansol,Darjeeling",
  ML: "Shillong", MN: "Imphal", NL: "Kohima,Dimapur", DN: "Silvassa,Daman,Diu", MH: "Mumbai=Bombay,Navi Mumbai,Pune=Poona,Nagpur,Nashik=Nasik,Thane,Kolhapur,Solapur,Lonavala,Chhatrapati Sambhajinagar=Aurangabad",
  TG: "Hyderabad,Secunderabad,Warangal,Karimnagar,Nizamabad,Khammam", OD: "Bhubaneswar=Bhubaneshwar,Cuttack,Puri,Rourkela", TR: "Agartala", MZ: "Aizawl", GA: "Panaji=Panjim,Margao,Vasco da Gama",
  KA: "Bengaluru=Bangalore=Blr,Mysuru=Mysore,Mangaluru=Mangalore,Hubballi=Hubli,Belagavi=Belgaum,Dharwad,Udupi,Shivamogga=Shimoga,Ballari=Bellary,Tumakuru=Tumkur,Hampi,Coorg=Madikeri=Kodagu,Whitefield,Channapatna",
  AP: "Visakhapatnam=Vizag,Vijayawada,Guntur,Tirupati,Nellore,Kurnool,Rajahmundry=Rajamahendravaram,Kakinada,Amaravati,Anantapur",
  KL: "Kochi=Cochin=Ernakulam,Thiruvananthapuram=Trivandrum,Kozhikode=Calicut,Thrissur=Trichur,Kannur,Alappuzha=Alleppey,Kollam,Munnar,Kottayam",
  TN: "Chennai=Madras,Coimbatore=Kovai,Madurai,Tiruchirappalli=Trichy,Salem,Vellore,Hosur,Tiruppur=Tirupur,Ooty,Kanchipuram,Erode,Thanjavur=Tanjore", PY: "Puducherry", AN: "Port Blair=Sri Vijaya Puram",
};

type Entry = { word: string; state: string; city?: string };
const entries: Entry[] = [
  ...Object.entries(STATE_WORDS).flatMap(([state, words]) => words.split("|").map((word) => ({ word, state }))),
  ...Object.entries(CITIES).flatMap(([state, list]) => list.split(",").flatMap((c) => c.split("=").map((word, _i, all) => ({ word: word.toLowerCase(), state, city: all[0] })))),
].sort((a, b) => b.word.length - a.word.length); // longest first, so "Navi Mumbai" isn't read as "Mumbai"
const CODES = /\b(TN|KA|MH|AP|TS|UP|MP|WB|GJ|RJ|HP|HR|PB|KL)\b/g;

export function findPlaces(text: string): { states: string[]; cities: string[] } {
  const states = new Set<string>(), cities = new Set<string>();
  for (const m of text.match(CODES) ?? []) states.add(m === "TS" ? "TG" : m);
  let rest = ` ${text.toLowerCase().replace(/[^\p{L}\p{M}&]+/gu, " ")} `;
  for (const e of entries) {
    if (!rest.includes(` ${e.word} `)) continue;
    rest = rest.replaceAll(` ${e.word} `, " | ");
    states.add(e.state);
    if (e.city) cities.add(e.city);
  }
  return { states: [...states], cities: [...cities] };
}

/** Counts each enquiry or order once for every state and city it names. */
export function tallyPlaces(rows: string[]) {
  const states: Record<string, number> = {}, cities: Record<string, number> = {};
  let blank = 0, unknown = 0;
  for (const r of rows) {
    if (!r.trim()) { blank++; continue; }
    const p = findPlaces(r);
    if (!p.states.length) unknown++;
    for (const s of p.states) states[s] = (states[s] ?? 0) + 1;
    for (const c of p.cities) cities[c] = (cities[c] ?? 0) + 1;
  }
  return { states, cities: Object.entries(cities).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), blank, unknown };
}

/** 0 for none, then 1 (lightest) to 5 (darkest). */
export const heatLevel = (n: number, max: number) => (n <= 0 || max <= 0 ? 0 : Math.max(1, Math.ceil((5 * n) / max)));
