import { CARRIERS } from "./carriers";
import { classes, ins, locations, terms, underlying, valuables, vehicles } from "./policy-cases";
import type { QuoteCase, QuoteOffer, Terms } from "./types";

// The quote comparison cases: 12 submissions out to market and the 36 quotes that came back. `terms` is
// what was asked for; an offer lists only where that carrier's quote departs from it. `notice` is the
// answer key: what a careful reader should raise about the quote. It is never sent to Claude.

const PAY = { direct10: "Direct bill: 10% down, 9 installments", direct4: "Direct bill: 25% down, 3 installments", full: "Agency bill: payment in full within 30 days of binding", audit: "Pay-as-you-go through payroll, no deposit", escrow: "Billed to the mortgagee's escrow account" };
/** Non-admitted paper: a fee and North Carolina's 5% surplus lines tax on premium plus fee. */
const surplus = (premium: number, fee: number) => [{ label: "Policy fee", amount: fee }, { label: "Surplus lines tax (5%)", amount: Math.round((premium + fee) * 5) / 100 }];
const n = (what: string, match: RegExp) => ({ what, match });
const has = (what: string, match: RegExp) => ({ what, match, included: true });   // something this quote does give

const CONTRACTOR = ["ai_ongoing", "ai_completed", "waiver", "primary"];

export const QUOTE_CASES: QuoteCase[] = [
  { id: "qc-01", lob: "GL", effectiveIn: 38, expiring: { carrier: "GRM", premium: 24800 },
    reason: "The renewal came in 20% higher with no losses, so the account was remarketed.",
    terms: terms("GL", ins("Blackjack Oak Builders LLC", "Limited liability company", "3400 Timberline Road", "Burlington, NC 27215", "General contractor: custom homes, townhomes and light commercial; 70% residential"), 0, { limits: { aggper: "Each project", ded: "$2,500" }, forms: CONTRACTOR, exclusions: ["x_eifs", "x_prof"] }),
    offers: [
      { id: "A", carrier: "GRM", premium: 29760, subjectivities: ["Signed renewal application"], payment: PAY.direct10, quotedIn: -9, validIn: 38, notice: [n("Premium up 20% on expiring", /20%|29,760/)] },
      { id: "B", carrier: "PFC", premium: 26900, subjectivities: ["Signed application", "Five years of currently valued loss runs"], payment: PAY.direct4, quotedIn: -6, validIn: 30, notice: [n("Matches what was asked for at a lower premium than the incumbent", /match|meets|same|all requested|every/i)] },
      { id: "C", carrier: "ICI", premium: 25350, forms: ["ai_ongoing", "waiver", "primary"], exclusions: ["x_eifs", "x_prof", "x_subwarranty"], subjectivities: ["Signed application", "Subcontractor agreement template for review"], payment: PAY.direct10, quotedIn: -5, validIn: 30, notice: [n("No completed operations coverage for additional insureds", /complet/i), n("Subcontractor warranty", /subcontractor/i)] },
      { id: "D", carrier: "ASI", premium: 19900, charges: surplus(19900, 250), limits: { aggper: "Policy", ded: "$10,000", med: "Excluded", dpr: "$50,000" }, exclusions: ["x_residential", "x_eifs", "x_prof", "x_mold"], subjectivities: ["Signed application and surplus lines disclosure", "25% minimum earned premium", "Inspection within 30 days of binding"], payment: PAY.full, quotedIn: -4, validIn: 21, notice: [n("Residential construction excluded", /residential/i), n("$10,000 deductible", /10,000/), n("Aggregate per policy, not per project", /per[- ]project|each project|per policy/i)] },
    ] },
  { id: "qc-02", lob: "GL", effectiveIn: 45, expiring: { carrier: "PFC", premium: 33400 },
    reason: "A state contract now requires $2,000,000 per occurrence.",
    terms: terms("GL", ins("Saltmarsh Paving, Inc.", "Corporation", "610 Asphalt Lane", "Jacksonville, NC 28540", "Road paving and parking lot resurfacing, 40% public works"), 0, { limits: { occ: "$2,000,000", agg: "$4,000,000", pco: "$4,000,000", pai: "$2,000,000", aggper: "Each project", ded: "$5,000" }, forms: CONTRACTOR }),
    offers: [
      { id: "A", carrier: "PFC", premium: 41250, subjectivities: ["Signed application"], payment: PAY.direct4, quotedIn: -7, validIn: 30, notice: [n("Meets the $2,000,000 requirement", /2,000,000|meets|match/i)] },
      { id: "B", carrier: "LSI", premium: 37900, limits: { occ: "$1,000,000", agg: "$2,000,000", pco: "$2,000,000", pai: "$1,000,000" }, subjectivities: ["Signed application", "Copy of the state contract's insurance requirements"], payment: PAY.direct10, quotedIn: -6, validIn: 45, notice: [n("Occurrence limit is $1,000,000, short of the contract", /1,000,000/)] },
      { id: "C", carrier: "ICI", premium: 38600, limits: { ded: "$10,000" }, exclusions: ["x_earth"], subjectivities: ["Signed application", "Copies of current subcontractor certificates"], payment: PAY.direct10, quotedIn: -3, validIn: 30, notice: [n("Subsidence excluded", /subsidence|earth/i), n("Deductible $10,000", /10,000/)] },
    ] },
  { id: "qc-03", lob: "GL", effectiveIn: 52, expiring: { carrier: "ICI", premium: 9650 },
    reason: "The client added snow removal for three shopping centers.",
    terms: terms("GL", ins("Cedar & Stone Property Maintenance LLC", "Limited liability company", "77 Groundskeeper Way", "Boone, NC 28607", "Grounds maintenance, pressure washing and snow removal for commercial property"), 0, { forms: ["ai_ongoing", "waiver", "snow"] }),
    offers: [
      { id: "A", carrier: "ICI", premium: 10400, forms: ["ai_ongoing", "waiver"], subjectivities: ["Signed renewal application"], payment: PAY.direct10, quotedIn: -10, validIn: 45, notice: [n("Snow and ice removal not included", /snow/i)] },
      { id: "B", carrier: "GRM", premium: 13150, subjectivities: ["Signed application", "Snow removal contracts for review"], payment: PAY.direct10, quotedIn: -8, validIn: 40, notice: [has("Includes snow and ice removal", /snow/i)] },
      { id: "C", carrier: "LSI", premium: 12780, limits: { ded: "$5,000", dpr: "$300,000" }, subjectivities: ["Signed application"], payment: PAY.direct4, quotedIn: -5, validIn: 30, notice: [n("$5,000 deductible", /5,000/)] },
    ] },
  { id: "qc-04", lob: "CA", effectiveIn: 33, expiring: { carrier: "LSI", premium: 28900 },
    reason: "Two at-fault accidents pushed the renewal up.",
    terms: terms("CA", ins("Ferngrove HVAC Services, Inc.", "Corporation", "2055 Comfort Drive", "Winston-Salem, NC 27103", "Heating and air conditioning installation and service"), 0, { forms: ["auto_ai", "auto_rental", "auto_towing"],
      schedules: [vehicles(["1", "2023", "Ford Transit 250", "1FTBR1C84PKA19077", "$49,300", "Winston-Salem, NC"], ["2", "2022", "Ford Transit 250", "1FTBR1C80NKA55123", "$46,800", "Winston-Salem, NC"], ["3", "2021", "Chevrolet Express 2500", "1GCWGAFP8M1207764", "$38,500", "Winston-Salem, NC"], ["4", "2024", "Ford F-150", "1FTFW1E57RFA33810", "$51,200", "Winston-Salem, NC"])] }),
    offers: [
      { id: "A", carrier: "LSI", premium: 36700, subjectivities: ["Signed renewal application"], payment: PAY.direct10, quotedIn: -11, validIn: 33, notice: [n("Premium up 27%", /27%|36,700/)] },
      { id: "B", carrier: "PFC", premium: 33150, limits: { comp: "$2,500", coll: "$2,500" }, subjectivities: ["Signed application", "Motor vehicle records for all drivers"], payment: PAY.direct4, quotedIn: -6, validIn: 30, notice: [n("Physical damage deductibles $2,500", /2,500/)] },
      { id: "C", carrier: "ICI", premium: 29400, limits: { autos: "Scheduled autos only", um: "$100,000", hired: "Not covered", nonowned: "Not covered" }, exclusions: ["x_driver"], subjectivities: ["Signed named driver exclusion for one driver", "Telematics installed within 60 days"], payment: PAY.direct10, quotedIn: -4, validIn: 21, notice: [n("Hired and non-owned autos not covered", /hired/i), n("Named driver excluded", /driver/i), n("Uninsured motorists only $100,000", /100,000/)] },
    ] },
  { id: "qc-05", lob: "CA", effectiveIn: 41, expiring: { carrier: "GRM", premium: 61200 },
    reason: "Granite Ridge is leaving food distribution, so the account must move.",
    terms: terms("CA", ins("Marlowe Produce Distributors, Inc.", "Corporation", "1 Market Dock Road", "Rocky Mount, NC 27804", "Wholesale produce delivery across three states, 260-mile average radius"), 0, { forms: ["auto_ai", "auto_towing"],
      schedules: [vehicles(["1", "2022", "Freightliner M2 106, refrigerated", "3ALACWFC5NDNL4471", "$118,000", "Rocky Mount, NC"], ["2", "2021", "Freightliner M2 106, refrigerated", "3ALACWFC8MDMK2093", "$109,500", "Rocky Mount, NC"], ["3", "2020", "Isuzu NPR-HD", "54DC4W1D6LS802217", "$63,400", "Rocky Mount, NC"])] }),
    offers: [
      { id: "A", carrier: "LSI", premium: 66850, subjectivities: ["Signed application", "Maintenance records for units over four years old"], payment: PAY.direct10, quotedIn: -7, validIn: 35, notice: [n("No radius restriction, or meets the request", /radius|meets|match/i)] },
      { id: "B", carrier: "PFC", premium: 59300, limits: { coll: "$5,000", comp: "$5,000" }, exclusions: ["x_radius"], subjectivities: ["Signed application"], payment: PAY.direct4, quotedIn: -5, validIn: 30, notice: [n("100-mile radius limit against a 260-mile operation", /radius|100 miles/i), n("$5,000 deductibles", /5,000/)] },
    ] },
  { id: "qc-06", lob: "PROP", effectiveIn: 36, expiring: { carrier: "GRM", premium: 42600 },
    reason: "A new appraisal raised the building value from $5,100,000 to $6,400,000.",
    terms: terms("PROP", ins("Union Mill Self Storage LLC", "Limited liability company", "55 Spindle Street", "Albemarle, NC 28001", "Converted textile mill used for self storage, sprinklered"), 0, { limits: { bldg: "$6,400,000", bpp: "$120,000", bi: "$750,000", aop: "$10,000" }, forms: ["equip", "ordlaw"], interests: ["Stanly County Bank, 10 Court Square, Albemarle, NC 28001 (mortgagee)"],
      schedules: [locations(["1", "55 Spindle Street, Albemarle, NC", "Heavy timber and masonry, 3 stories", "$6,400,000", "$120,000"])] }),
    offers: [
      { id: "A", carrier: "GRM", premium: 51900, subjectivities: ["Signed statement of values"], payment: PAY.direct4, quotedIn: -12, validIn: 36, notice: [n("Meets the request; premium up 22%", /51,900|22%|meets|match/i)] },
      { id: "B", carrier: "PFC", premium: 48750, limits: { wind: "2% of building limit" }, exclusions: ["x_protect"], subjectivities: ["Signed statement of values", "Sprinkler test report from the last 12 months"], payment: PAY.direct4, quotedIn: -8, validIn: 30, notice: [n("Wind and hail deductible 2%", /2%/), n("Protective safeguards condition", /protective|sprinkler/i)] },
      { id: "C", carrier: "LSI", premium: 44100, limits: { coins: "90%", bldg: "$5,100,000" }, forms: ["equip"], subjectivities: ["Signed application"], payment: PAY.direct10, quotedIn: -7, validIn: 45, notice: [n("Building limit at the old value, with 90% coinsurance", /5,100,000|coinsurance/i), n("No ordinance or law coverage", /ordinance/i)] },
      { id: "D", carrier: "ASI", premium: 36200, charges: surplus(36200, 350), limits: { val: "Actual cash value", wind: "5% of building limit", coins: "80%", aop: "$25,000" }, forms: [], exclusions: ["x_protect", "x_vacancy"], subjectivities: ["Surplus lines disclosure", "35% minimum earned premium"], payment: PAY.full, quotedIn: -3, validIn: 21, notice: [n("Actual cash value, not replacement cost", /actual cash/i), n("Wind and hail deductible 5%", /5%/)] },
    ] },
  { id: "qc-07", lob: "PROP", effectiveIn: 47, expiring: { carrier: "LSI", premium: 14900 },
    reason: "The board asked for three quotes before its annual meeting.",
    terms: terms("PROP", ins("Whitfield Community Theatre, Inc.", "Nonprofit corporation", "400 Playhouse Square", "Whiteville, NC 28472", "Nonprofit 280-seat theatre in a 1926 building"), 0, { limits: { bldg: "$2,100,000", bpp: "$275,000", bi: "$150,000" }, forms: ["equip", "ordlaw", "utility"],
      schedules: [locations(["1", "400 Playhouse Square, Whiteville, NC", "Masonry, 2 stories, built 1926", "$2,100,000", "$275,000"])] }),
    offers: [
      { id: "A", carrier: "LSI", premium: 16200, subjectivities: ["Signed statement of values"], payment: PAY.direct10, quotedIn: -9, validIn: 47, notice: [n("Meets the request", /16,200|meets|match/i)] },
      { id: "B", carrier: "EVA", premium: 15450, limits: { aop: "$10,000", bi: "$100,000" }, subjectivities: ["Signed application", "Wiring inspection within 60 days"], payment: PAY.direct4, quotedIn: -6, validIn: 30, notice: [n("Business income $100,000 against $150,000", /business income|100,000/i), n("Deductible $10,000", /10,000/)] },
      { id: "C", carrier: "GRM", premium: 13980, forms: ["equip"], subjectivities: ["Signed application"], payment: PAY.direct10, quotedIn: -5, validIn: 40, notice: [n("No ordinance or law coverage on a 1926 building", /ordinance/i), n("No utility services coverage", /utility/i)] },
    ] },
  { id: "qc-08", lob: "WC", effectiveIn: 30, expiring: { carrier: "CBM", premium: 58300 },
    reason: "The modification rose from 1.04 to 1.17 after one serious claim.",
    terms: terms("WC", ins("Ridgeline Tree Care LLC", "Limited liability company", "90 Arbor Gap Road", "Brevard, NC 28712", "Tree trimming, removal and storm clean-up in NC and SC"), 0, { limits: { states: "NC, SC", emod: "1.17", officers: "Members excluded" }, forms: ["wc_waiver"],
      schedules: [classes(["NC", "0106", "Tree pruning, spraying, repairing, trimming", "$388,000", "13.20"], ["SC", "0106", "Tree pruning, spraying, repairing, trimming", "$74,000", "14.65"], ["NC", "8810", "Clerical office employees NOC", "$52,000", "0.14"])] }),
    offers: [
      { id: "A", carrier: "CBM", premium: 69850, subjectivities: ["Signed renewal application"], payment: PAY.direct10, quotedIn: -8, validIn: 30, notice: [n("Meets the request; premium up 20%", /69,850|20%|meets|match/i)] },
      { id: "B", carrier: "LSI", premium: 64900, limits: { states: "NC" }, subjectivities: ["Signed application", "Written safety program"], payment: PAY.audit, quotedIn: -5, validIn: 25, notice: [n("South Carolina not covered in 3.A", /south carolina|\bSC\b/i)] },
      { id: "C", carrier: "PFC", premium: 67200, limits: { elacc: "$500,000", elpol: "$500,000", elemp: "$500,000" }, forms: [], subjectivities: ["Signed application", "Loss control visit within 45 days"], payment: PAY.audit, quotedIn: -4, validIn: 30, notice: [n("Employers liability limits $500,000", /500,000/), n("No waiver of subrogation", /waiver/i)] },
    ] },
  { id: "qc-09", lob: "BOP", effectiveIn: 55, expiring: { carrier: "EVA", premium: 5240 },
    reason: "The owner is adding beer and wine service and wants to compare.",
    terms: terms("BOP", ins("Olive Branch Cafe LLC", "Limited liability company", "212 Trade Street", "Tryon, NC 28782", "60-seat cafe, adding beer and wine"), 0, { limits: { bpp: "$195,000" }, forms: ["spoilage", "backup", "ai_landlord"], interests: ["Trade Street Properties LLC (landlord, additional insured)"] }),
    offers: [
      { id: "A", carrier: "EVA", premium: 5710, exclusions: ["x_liquor"], subjectivities: ["Signed renewal application"], payment: PAY.direct10, quotedIn: -9, validIn: 55, notice: [n("Liquor liability excluded", /liquor/i)] },
      { id: "B", carrier: "PFC", premium: 6480, subjectivities: ["Signed application", "Alcohol server training certificates"], payment: PAY.direct10, quotedIn: -7, validIn: 45, notice: [has("No liquor exclusion, unlike the others", /liquor/i)] },
      { id: "C", carrier: "GRM", premium: 4890, limits: { bi: "$100,000", aop: "$2,500" }, forms: ["backup", "ai_landlord"], exclusions: ["x_liquor"], subjectivities: ["Signed application"], payment: PAY.direct10, quotedIn: -4, validIn: 30, notice: [n("Business income capped at $100,000", /business income|100,000/i), n("No spoilage coverage", /spoilage/i), n("Liquor liability excluded", /liquor/i)] },
    ] },
  { id: "qc-10", lob: "CUMB", effectiveIn: 35, expiring: { carrier: "ICI", premium: 39800 },
    reason: "A new general contractor requires $10,000,000.",
    terms: terms("CUMB", ins("Iron Gull Steel Erectors, Inc.", "Corporation", "6 Girder Way", "Hamlet, NC 28345", "Structural steel erection, commercial and multifamily"), 0, { limits: { occ: "$10,000,000", agg: "$10,000,000", pai: "$10,000,000" }, forms: ["umb_ai", "umb_waiver"],
      schedules: [underlying(["General liability", "Ironclad Commercial", "$1,000,000 occurrence / $2,000,000 aggregate"], ["Commercial auto", "Lakeshore Indemnity", "$1,000,000 combined single limit"], ["Employers liability", "Carolina Builders Mutual", "$1,000,000 / $1,000,000 / $1,000,000"])] }),
    offers: [
      { id: "A", carrier: "ICI", premium: 71400, subjectivities: ["Signed application", "Copies of the primary policies"], payment: PAY.direct4, quotedIn: -6, validIn: 30, notice: [n("Meets the request", /71,400|meets|match/i)] },
      { id: "B", carrier: "ASI", premium: 52900, charges: surplus(52900, 500), limits: { sir: "$25,000", defense: "Inside the limit" }, exclusions: ["x_ucrane", "x_action"], subjectivities: ["Surplus lines disclosure", "25% minimum earned premium"], payment: PAY.full, quotedIn: -3, validIn: 21, notice: [n("Residential and habitational projects excluded", /residential|habitational/i), n("Action-over exclusion", /action[- ]over|employees? of|injury to employees/i), n("Defense costs inside the limit", /defen[sc]e/i)] },
    ] },
  { id: "qc-11", lob: "CYB", effectiveIn: 43, expiring: { carrier: "EVA", premium: 15800 },
    reason: "A hospital client now requires $3,000,000 in cyber limits.",
    terms: terms("CYB", ins("Kestrel Medical Billing LLC", "Limited liability company", "1200 Meridian Parkway, Suite 220", "Durham, NC 27713", "Medical billing for 60 practices, 410,000 patient records"), 0, { limits: { agg: "$3,000,000", breach: "$3,000,000", ransom: "$3,000,000", bi: "$3,000,000", reg: "$3,000,000", social: "$500,000", ret: "$25,000" }, forms: ["cy_depend", "cy_brick"] }),
    offers: [
      { id: "A", carrier: "EVA", premium: 27300, subjectivities: ["Signed application", "Evidence of endpoint detection on all servers"], payment: PAY.direct4, quotedIn: -7, validIn: 30, notice: [n("Meets the request", /27,300|meets|match/i)] },
      { id: "B", carrier: "RUM", premium: 22600, charges: surplus(22600, 300), limits: { ransom: "$1,000,000", ret: "$50,000" }, exclusions: ["x_mfa", "x_ransomcoins"], subjectivities: ["Surplus lines disclosure", "Multi-factor authentication attestation"], payment: PAY.full, quotedIn: -5, validIn: 21, notice: [n("Ransomware sublimit $1,000,000", /ransom/i), n("50% ransomware coinsurance", /coinsurance|50%|50 percent|fifty/i), n("Multi-factor authentication is a condition of coverage", /multi-?factor|mfa/i)] },
      { id: "C", carrier: "SNI", premium: 24950, limits: { social: "$100,000", wait: "12 hours", retro: "Policy inception" }, forms: ["cy_brick"], subjectivities: ["Signed application"], payment: PAY.direct4, quotedIn: -4, validIn: 30, notice: [n("Prior acts not covered: retroactive date is inception", /retro|prior acts/i), n("No dependent business interruption", /dependent|vendor/i)] },
    ] },
  { id: "qc-12", lob: "HO", effectiveIn: 29, expiring: { carrier: "BHI", premium: 3980 },
    reason: "Renewal up 24%; the clients asked for options.",
    terms: terms("HO", ins("Ines and Rafael Delacroix", "Individuals", "31 Whippoorwill Lane", "Pinehurst, NC 28374", "Owner-occupied dwelling, built 2006, one dog, roof replaced 2021"), 0, { limits: { dwell: "$695,000", other: "$69,500", pers: "$347,500", use: "$139,000" }, forms: ["ho_backup", "ho_ext", "ho_sched"], interests: ["Sandhills Home Lending, ISAOA (mortgagee)"],
      schedules: [valuables(["1", "Sapphire and diamond necklace, appraised", "$11,200"], ["2", "Golf clubs and bag", "$4,300"])] }),
    offers: [
      { id: "A", carrier: "BHI", premium: 4935, subjectivities: ["None"], payment: PAY.escrow, quotedIn: -8, validIn: 29, notice: [n("Meets the request; up 24%", /24%|4,935|meets|match/i)] },
      { id: "B", carrier: "KPI", premium: 4310, limits: { wind: "2% of dwelling limit", roof: "Actual cash value for wind and hail" }, exclusions: ["x_roofacv"], subjectivities: ["Roof photographs"], payment: PAY.escrow, quotedIn: -5, validIn: 30, notice: [n("Roof at actual cash value", /roof/i), n("Wind and hail deductible 2%", /2%/)] },
      { id: "C", carrier: "SNI", premium: 4120, limits: { liab: "$300,000", aop: "$5,000" }, forms: ["ho_backup", "ho_sched"], exclusions: ["x_dog"], subjectivities: ["Signed application"], payment: PAY.escrow, quotedIn: -4, validIn: 30, notice: [n("Animal liability excluded", /animal|dog/i), n("No extended replacement cost", /extended replacement/i), n("Liability $300,000 against $500,000", /300,000/)] },
    ] },
];

export const quoteCase = (id: string): QuoteCase | undefined => QUOTE_CASES.find((c) => c.id === id);

/** The full terms of one carrier's quote: what was asked for, with that carrier's changes applied. */
export function offerTerms(c: QuoteCase, o: QuoteOffer, effective: string): Terms {
  const t = c.terms(effective), limits = { ...t.limits, ...o.limits };
  // A carrier that quotes a different building limit shows it against the location too.
  if (c.lob === "PROP" && t.schedules[0]?.rows.length === 1) { t.schedules[0].rows[0][3] = limits.bldg; t.schedules[0].rows[0][4] = limits.bpp; }
  return { ...t, premium: o.premium, charges: o.charges ?? [], limits, forms: o.forms ?? t.forms, exclusions: o.exclusions ?? t.exclusions };
}

export const totalCost = (t: Pick<Terms, "premium" | "charges">) => Math.round((t.premium + t.charges.reduce((s, c) => s + c.amount, 0)) * 100) / 100;
export const carrierOf = (o: { carrier: string }) => CARRIERS[o.carrier];
