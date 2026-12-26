/** Facts about the company, as published on nyikaventure.co.tz. Change them here only. */
export const COMPANY = {
  phone: "255794370743",
  email: "info@nyikaventure.co.tz",
  site: "https://nyikaventure.co.tz",
  address: ["Wing A, 2nd Floor", "Plot No. 1401A, Chole Road", "Masaki, Dar es Salaam", "P.O. Box 20264"],
  /** The point is the Google plus code 774H+PP8, Chole Rd, Dar es Salaam. */
  directions: "https://www.google.com/maps/dir/?api=1&destination=-6.743212%2C39.279328",
  map: "https://www.google.com/maps?q=-6.743212,39.279328(Nyika+Venture+HQ)&z=16&output=embed",
  social: [
    ["Instagram", "https://www.instagram.com/nyikaventure_"],
    ["LinkedIn", "https://www.linkedin.com/in/nyika-venture-5b5715285"],
    ["YouTube", "https://www.youtube.com/@Nyikaventures"],
  ],
} as const;

/** The company line: Kiswahili, then English. */
export const TAGLINE = ["Kilimo ni zaidi ya biashara. Ni Maisha.", "Farming is more than a business. It is Life."] as const;

export const PARTNERS = [
  ["agra", "AGRA"], ["costech", "COSTECH"], ["bbt", "Building a Better Tomorrow"], ["sahara", "Sahara Ventures"],
  ["openmap", "OpenMap Development Tanzania"], ["tsa", "Tanzania Startup Association"], ["tcai", "TCAI"],
] as const;

type Pair = readonly [string, string];
/** Question and answer, each in Kiswahili then English. `acres` is the size that gets a day of its own. */
export const faq = (acres: number): { q: Pair; a: Pair }[] => [
  { q: ["Bei inahesabiwaje?", "How is the price worked out?"],
    a: ["Bei ni kwa ekari. Tukileta dawa au mbolea, au kama kuna usafiri, tunaongeza gharama hiyo. Unaona jumla kamili kabla ya kulipa.", "You pay per acre. If we bring the product, or there is transport, that is added. You see the full total before you pay."] },
  { q: ["Ninalipa lini?", "When do I pay?"],
    a: ["Baada ya sisi kuthibitisha siku na bei, na wewe kukubali. Kughairi kabla ya kulipa ni bure.", "After we confirm the day and price, and you agree. Cancelling before you pay is free."] },
  { q: ["Shamba langu ni dogo. Mnaweza kuja?", "My farm is small. Will you come?"],
    a: [`Ndiyo. Chini ya ekari ${acres}, unaweza kuungana na wakulima wa karibu kwa safari moja. Wakati wa kampeni tunakuja eneo lako kwa tarehe maalum.`, `Yes. Under ${acres} acres, you can share one trip with farmers near you. During a campaign we come to your area on set dates.`] },
  { q: ["Nani analeta dawa au mbolea?", "Who brings the pesticide or fertiliser?"],
    a: ["Unaweza kutumia yako, au sisi tukuletee. Ukiwa hujui cha kutumia, tutakusaidia kuchagua.", "Use your own, or we bring it. If you are not sure what to use, we help you choose."] },
  { q: ["Je, kunyunyizia kwa droni ni salama?", "Is drone spraying safe?"],
    a: ["Droni inalenga mazao, na hakuna mtu anayetembea shambani akibeba kemikali. Rubani hupanga safari kulingana na zao, hali ya hewa na mazingira. Watu na mifugo wakae nje ya shamba hadi rubani aseme ni salama.", "The drone targets the crop, and nobody walks through the field carrying chemicals. The pilot plans around the crop, the weather and the surroundings. Keep people and animals off the field until the pilot says it is safe."] },
  { q: ["Mnafanya kazi wapi?", "Where do you work?"],
    a: ["Ofisi yetu iko Masaki, Dar es Salaam. Timu zetu hufanya kazi mashambani Tanzania, ikiwemo Morogoro. Tuambie ulipo, tutakujibu.", "Our office is in Masaki, Dar es Salaam. Our teams work in the field across Tanzania, including Morogoro. Tell us where you are and we will answer."] },
  { q: ["Nitapata nini baada ya kazi?", "What do I get after the work?"],
    a: ["Ripoti kwenye programu: ramani ya shamba, majibu ya udongo au eneo lililonyunyiziwa. Inabaki kwenye Shamba Langu.", "A report in the app: your farm map, soil results or the area we sprayed. It stays in My Farm."] },
  { q: ["Je, ni lazima nitumie programu?", "Do I have to use the app?"],
    a: ["Hapana. Piga simu au tuma WhatsApp. Programu inakusaidia kufuatilia oda na kutunza ripoti zako.", "No. Call or send a WhatsApp message. The app helps you follow your order and keep your reports."] },
];
