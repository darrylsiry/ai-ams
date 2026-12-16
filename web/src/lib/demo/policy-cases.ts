import { LINES, limitDef } from "./lines";
import { FORMS } from "./forms";
import type { Insured, Lob, Planted, PolicyCase, Schedule, Severity, Terms } from "./types";

// The policy check cases: 24 bound submissions and the policies their carriers issued. Eight policies
// match; sixteen carry one to six planted errors. Planted errors are never sent to Claude or shown in
// the app: they are what scripts/demo-score.mjs marks its findings against.

const plusYear = (iso: string) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4) === "-02-29" ? "-02-28" : iso.slice(4)}`;

export const ins = (name: string, entity: string, street: string, city: string, operations: string): Insured => ({ name, entity, street, city, operations });

type Extra = { limits?: Record<string, string>; forms?: string[]; exclusions?: string[]; schedules?: Schedule[]; interests?: string[]; charges?: Terms["charges"] };

export const terms = (lob: Lob, insured: Insured, premium: number, o: Extra = {}) => (effective: string): Terms => ({
  insured: { ...insured }, effective, expiration: plusYear(effective), premium, charges: (o.charges ?? []).map((c) => ({ ...c })),
  limits: { ...Object.fromEntries(LINES[lob].limits.map((l) => [l.key, l.std])), ...o.limits },
  forms: [...(o.forms ?? [])], exclusions: [...(o.exclusions ?? [])],
  schedules: (o.schedules ?? []).map((s) => ({ ...s, rows: s.rows.map((r) => [...r]) })), interests: [...(o.interests ?? [])],
});

export const vehicles = (...rows: string[][]): Schedule => ({ title: "Schedule of covered autos", head: ["No.", "Year", "Make and model", "VIN", "Cost new", "Garaged"], widths: [30, 38, 138, 138, 70, 98], rows });
export const classes = (...rows: string[][]): Schedule => ({ title: "Classification of operations", head: ["State", "Code", "Classification", "Estimated payroll", "Rate per $100"], widths: [42, 48, 232, 100, 90], rows });
export const locations = (...rows: string[][]): Schedule => ({ title: "Schedule of locations", head: ["Loc.", "Address", "Construction", "Building limit", "Contents limit"], widths: [34, 200, 110, 84, 84], rows });
export const underlying = (...rows: string[][]): Schedule => ({ title: "Schedule of underlying insurance", head: ["Coverage", "Carrier", "Limits"], widths: [150, 150, 212], rows });
export const valuables = (...rows: string[][]): Schedule => ({ title: "Schedule of personal property", head: ["Item", "Description", "Amount"], widths: [40, 372, 100], rows });

// ── Ways a carrier gets a policy wrong
const p = (id: string, what: string, severity: Severity, match: RegExp, apply: (t: Terms) => void): Planted => ({ id, what, severity, match, apply });

const limit = (lob: Lob, key: string, issued: string, severity: Severity, match?: RegExp): Planted => {
  const def = limitDef(lob, key)!;
  return p(`limit-${key}`, `${def.label} issued as ${issued}`, severity, match ?? new RegExp(esc(issued).replace(/^\\\$/, "\\$?"), "i"), (t) => { t.limits[key] = issued; });
};
const missing = (key: string, severity: Severity, match: RegExp): Planted =>
  p(`missing-${key}`, `Missing: ${FORMS[key].title}`, severity, match, (t) => { t.forms = t.forms.filter((k) => k !== key); });
const added = (key: string, severity: Severity, match: RegExp): Planted =>
  p(`added-${key}`, `Not quoted: ${FORMS[key].title}`, severity, match, (t) => { t.exclusions.push(key); });
const cell = (id: string, what: string, row: number, col: number, value: string, severity: Severity, match: RegExp): Planted =>
  p(id, what, severity, match, (t) => { t.schedules[0].rows[row][col] = value; });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const GL_CONTRACTOR = ["ai_ongoing", "ai_completed", "waiver", "primary"];

const HAW: Insured = ins("Haw River Framing LLC", "Limited liability company", "2140 Old Mill Road, Suite 210", "Graham, NC 27253", "Wood framing contractor: single-family homes, townhomes and light commercial");

export const POLICY_CASES: PolicyCase[] = [
  // ── General liability
  { id: "pc-01", lob: "GL", carrier: "PFC", kind: "renewal", effectiveIn: -24, issuedIn: -2,
    notes: "The insured builds homes and townhomes. Upstream general contractors require completed operations coverage and a per-project aggregate.",
    terms: terms("GL", HAW, 26900, { limits: { aggper: "Each project", ded: "$2,500" }, forms: GL_CONTRACTOR, exclusions: ["x_eifs", "x_prof"] }),
    planted: [
      limit("GL", "aggper", "Policy", "high", /per[- ]project|each project|aggregate appl/i),
      missing("ai_completed", "high", /complet/i),
      limit("GL", "ded", "$5,000", "medium", /deductible/i),
      added("x_residential", "high", /residential/i),
      p("suite", "Suite 201 instead of Suite 210", "low", /suite|\b201\b|address/i, (t) => { t.insured.street = "2140 Old Mill Road, Suite 201"; }),
    ] },
  { id: "pc-02", lob: "GL", carrier: "ICI", kind: "new", effectiveIn: -19, issuedIn: -1,
    terms: terms("GL", ins("Bellweather Janitorial Services, Inc.", "Corporation", "88 Commerce Park Drive, Unit 4", "Garner, NC 27529", "Janitorial services for offices and medical buildings"), 8420, { limits: { dpr: "$300,000" }, forms: ["ai_ongoing", "waiver", "primary"], exclusions: ["x_mold"] }),
    planted: [] },
  { id: "pc-03", lob: "GL", carrier: "GRM", kind: "renewal", effectiveIn: -31, issuedIn: -4,
    terms: terms("GL", ins("Larkspur Landscaping & Irrigation LLC", "Limited liability company", "615 Nursery Lane", "Pittsboro, NC 27312", "Landscape installation, irrigation and winter snow removal for commercial clients"), 11350, { forms: ["ai_ongoing", "ai_completed", "waiver", "snow"], exclusions: ["x_prof"] }),
    planted: [
      missing("waiver", "high", /waiver|subrogation|recovery/i),
      limit("GL", "med", "$10,000", "low", /medical/i),
    ] },
  // ── Commercial auto
  { id: "pc-04", lob: "CA", carrier: "LSI", kind: "renewal", effectiveIn: -27, issuedIn: -3,
    notes: "The 2024 Transit was added at renewal. The insured rents box trucks several times a month.",
    terms: terms("CA", ins("Tidal Creek Plumbing Co.", "Corporation", "1907 Castle Hayne Road", "Wilmington, NC 28405", "Residential and commercial plumbing contractor"), 19860, { forms: ["auto_ai", "auto_rental", "auto_towing"],
      schedules: [vehicles(["1", "2022", "Ford F-250 Super Duty", "1FT7X2B64NED41877", "$52,400", "Wilmington, NC"], ["2", "2021", "Ram ProMaster 2500", "3C6LRVDG5ME538214", "$41,900", "Wilmington, NC"], ["3", "2024", "Ford Transit 350 Cargo", "1FTBW2CM8RKA60392", "$58,750", "Wilmington, NC"], ["4", "2019", "Chevrolet Silverado 1500", "3GCPWCED7KG217645", "$38,200", "Leland, NC"])] }),
    planted: [
      p("vehicle-missing", "The 2024 Ford Transit is missing from the schedule", "high", /transit|A60392/i, (t) => { t.schedules[0].rows.splice(2, 1); t.schedules[0].rows[2][0] = "3"; }),
      cell("vin", "Two VIN digits swapped on the Ram ProMaster", 1, 3, "3C6LRVDG5ME358214", "medium", /vin|538214|358214/i),
      limit("CA", "hired", "Not covered", "high", /hired/i),
    ] },
  { id: "pc-05", lob: "CA", carrier: "GRM", kind: "renewal", effectiveIn: -22, issuedIn: -1,
    terms: terms("CA", ins("Copperline Courier, Inc.", "Corporation", "450 Airport Boulevard, Suite 12", "Morrisville, NC 27560", "Same-day document and parcel delivery"), 24310, { limits: { autos: "Scheduled, hired and non-owned autos" }, forms: ["auto_ai", "auto_rental"], exclusions: ["x_driver"], interests: ["Triangle Fleet Credit Union, PO Box 4410, Raleigh, NC 27602 (loss payee, vehicles 1 to 3)"],
      schedules: [vehicles(["1", "2023", "Nissan NV200", "3N6CM0KN4PK691208", "$27,300", "Morrisville, NC"], ["2", "2023", "Nissan NV200", "3N6CM0KN9PK691544", "$27,300", "Morrisville, NC"], ["3", "2022", "Toyota Prius", "JTDKAMFU8N3172066", "$26,850", "Morrisville, NC"])] }),
    planted: [] },
  { id: "pc-06", lob: "CA", carrier: "PFC", kind: "new", effectiveIn: -16, issuedIn: -2,
    terms: terms("CA", ins("Redwing Refrigeration LLC", "Limited liability company", "3312 Hawthorne Industrial Way", "Monroe, NC 28110", "Commercial refrigeration installation and service"), 13740, { forms: ["auto_ai", "auto_towing", "auto_lease"],
      schedules: [vehicles(["1", "2023", "Ford F-350 Super Duty", "1FT8W3DT5PEC08831", "$64,100", "Monroe, NC"], ["2", "2020", "GMC Savana 2500", "1GTW7AFG2L1184093", "$33,600", "Monroe, NC"])] }),
    planted: [
      limit("CA", "csl", "$500,000", "high", /single limit|auto\w* liability|each accident|500,000/i),
      limit("CA", "um", "$500,000", "high", /motorist|\bum\b/i),
    ] },
  // ── Workers' compensation
  { id: "pc-07", lob: "WC", carrier: "CBM", kind: "renewal", effectiveIn: -35, issuedIn: -5,
    notes: "Two crews work in Rock Hill, SC most of the year. The 0.88 modification was published before the quote.",
    terms: terms("WC", ins("Stonebridge Masonry, Inc.", "Corporation", "701 Kilnwood Avenue", "Gastonia, NC 28052", "Brick, block and stone masonry"), 48215, { limits: { states: "NC, SC", emod: "0.88", officers: "R. Stonebridge, President: excluded" }, forms: ["wc_waiver"],
      schedules: [classes(["NC", "5022", "Masonry NOC", "$612,000", "4.82"], ["SC", "5022", "Masonry NOC", "$238,000", "5.37"], ["NC", "8810", "Clerical office employees NOC", "$96,500", "0.14"])] }),
    planted: [
      p("state-sc", "South Carolina is missing from Item 3.A", "high", /south carolina|\bSC\b|3\.?A/i, (t) => { t.limits.states = "NC"; }),
      limit("WC", "emod", "1.08", "high", /modification|e-?mod|experience/i),
      limit("WC", "officers", "Included", "medium", /officer|president/i),
      p("premium", "Premium $59,172 instead of $48,215", "high", /premium/i, (t) => { t.premium = 59172; }),
    ] },
  { id: "pc-08", lob: "WC", carrier: "PFC", kind: "new", effectiveIn: -20, issuedIn: -3,
    terms: terms("WC", ins("Meadowlark Senior Care LLC", "Limited liability company", "29 Orchard Terrace", "Hickory, NC 28601", "Assisted living facility, 46 beds"), 37480, { limits: { emod: "0.94", officers: "Members included" }, forms: ["wc_volunteer"],
      schedules: [classes(["NC", "8824", "Retirement living centers, health care employees", "$884,000", "3.41"], ["NC", "8825", "Retirement living centers, food service employees", "$176,000", "2.26"], ["NC", "8810", "Clerical office employees NOC", "$142,000", "0.14"])] }),
    planted: [] },
  { id: "pc-09", lob: "WC", carrier: "LSI", kind: "renewal", effectiveIn: -29, issuedIn: -2,
    terms: terms("WC", ins("Pinnacle Point Roofing LLC", "Limited liability company", "5530 Ridge Pike", "Concord, NC 28027", "Commercial and residential roofing"), 71940, { limits: { emod: "1.02", officers: "Members excluded" }, forms: ["wc_waiver"],
      schedules: [classes(["NC", "5551", "Roofing, all kinds, and drivers", "$412,000", "14.90"], ["NC", "5606", "Contractor, executive supervisor", "$118,000", "1.12"], ["NC", "8810", "Clerical office employees NOC", "$64,000", "0.14"])] }),
    planted: [
      missing("wc_waiver", "high", /waiver|subrogation|recover/i),
      cell("payroll", "Roofing payroll $421,000 instead of $412,000", 0, 3, "$421,000", "medium", /payroll|421,000|412,000/i),
    ] },
  // ── Commercial property
  { id: "pc-10", lob: "PROP", carrier: "GRM", kind: "renewal", effectiveIn: -33, issuedIn: -4,
    notes: "The lender requires agreed value and is to be shown as mortgagee on both buildings.",
    terms: terms("PROP", ins("Old Depot Lofts LLC", "Limited liability company", "14 Depot Street", "Salisbury, NC 28144", "Owner of two mixed-use buildings: apartments over retail"), 31680, { limits: { bldg: "$4,850,000", bpp: "$60,000", bi: "$620,000", aop: "$10,000" }, forms: ["equip", "ordlaw"], interests: ["Yadkin River Savings Bank, 200 Main Street, Salisbury, NC 28144 (mortgagee, locations 1 and 2)"],
      schedules: [locations(["1", "14 Depot Street, Salisbury, NC", "Masonry, 3 stories", "$2,950,000", "$40,000"], ["2", "22 Depot Street, Salisbury, NC", "Masonry, 2 stories", "$1,900,000", "$20,000"])] }),
    planted: [
      limit("PROP", "coins", "90%", "high", /coinsurance|agreed value/i),
      limit("PROP", "wind", "5% of building limit", "high", /wind|hail/i),
      cell("loc2", "Location 2 building limit $1,090,000 instead of $1,900,000", 1, 3, "$1,090,000", "high", /1,090,000|1,900,000|location 2/i),
      p("bldg-total", "Building total $4,040,000 instead of $4,850,000 (follows from location 2)", "high", /4,040,000|4,850,000/i, (t) => { t.limits.bldg = "$4,040,000"; }),
      missing("ordlaw", "high", /ordinance/i),
      p("mortgagee", "Yadkin River Savings Bank is not shown as mortgagee", "high", /mortgagee|yadkin|lender/i, (t) => { t.interests = []; }),
    ] },
  { id: "pc-11", lob: "PROP", carrier: "PFC", kind: "renewal", effectiveIn: -18, issuedIn: -1,
    terms: terms("PROP", ins("Catawba Cold Storage, Inc.", "Corporation", "900 Railhead Road", "Newton, NC 28658", "Refrigerated warehouse for food distributors"), 58900, { limits: { bldg: "$6,200,000", bpp: "$1,450,000", bi: "$1,000,000", aop: "$25,000", wind: "2% of building limit" }, forms: ["equip", "utility", "ordlaw"], exclusions: ["x_protect"],
      schedules: [locations(["1", "900 Railhead Road, Newton, NC", "Insulated metal panel, 1 story", "$6,200,000", "$1,450,000"])] }),
    planted: [] },
  { id: "pc-12", lob: "PROP", carrier: "ASI", kind: "new", effectiveIn: -15, issuedIn: -2,
    notes: "The building has no sprinklers. The quote was issued with that disclosed.",
    terms: terms("PROP", ins("Fairgrounds Antique Mall LLC", "Limited liability company", "3805 Fairgrounds Road", "Shelby, NC 28150", "Multi-dealer antique mall, 34,000 square feet, unsprinklered"), 22750, { charges: [{ label: "Policy fee", amount: 250 }, { label: "Surplus lines tax (5%)", amount: 1150 }], limits: { bldg: "$1,750,000", bpp: "$225,000", bi: "$180,000", coins: "80%", wind: "2% of building limit" }, forms: ["equip"], exclusions: ["x_vacancy"],
      schedules: [locations(["1", "3805 Fairgrounds Road, Shelby, NC", "Frame with metal siding, 1 story", "$1,750,000", "$225,000"])] }),
    planted: [
      limit("PROP", "val", "Actual cash value", "high", /actual cash|valuation|replacement cost/i),
      added("x_protect", "high", /protective|sprinkler|alarm/i),
    ] },
  // ── Businessowners
  { id: "pc-13", lob: "BOP", carrier: "EVA", kind: "renewal", effectiveIn: -21, issuedIn: -2,
    terms: terms("BOP", ins("Juniper & Rye Bakery LLC", "Limited liability company", "118 South Elm Street", "Greensboro, NC 27401", "Bakery and cafe, walk-in coolers and freezers"), 4385, { limits: { bpp: "$240,000" }, forms: ["spoilage", "backup", "ai_landlord"], interests: ["Elm Street Partners LP, 120 South Elm Street, Greensboro, NC 27401 (landlord, additional insured)"] }),
    planted: [missing("spoilage", "high", /spoilage|refrigerat|perishable/i)] },
  { id: "pc-14", lob: "BOP", carrier: "PFC", kind: "renewal", effectiveIn: -26, issuedIn: -3,
    terms: terms("BOP", ins("Northgate Veterinary Clinic, P.A.", "Professional association", "2701 Guess Road", "Durham, NC 27705", "Small animal veterinary clinic"), 6120, { limits: { bldg: "$890,000", bpp: "$310,000" }, forms: ["vet_pl", "equip", "backup"], interests: ["Bull City Bank, 400 Morgan Street, Durham, NC 27701 (mortgagee)"] }),
    planted: [] },
  { id: "pc-15", lob: "BOP", carrier: "GRM", kind: "new", effectiveIn: -14, issuedIn: -1,
    notes: "The lease requires the landlord to be named as additional insured.",
    terms: terms("BOP", ins("Blue Kettle Bookshop, Inc.", "Corporation", "37 Haywood Street", "Asheville, NC 28801", "Independent bookshop with a tea counter"), 2940, { forms: ["ai_landlord", "backup"], interests: ["Haywood Street Holdings LLC, 35 Haywood Street, Asheville, NC 28801 (landlord, additional insured)"] }),
    planted: [
      p("entity", "Named insured is Blue Kettle Bookshop LLC, not Inc.", "high", /named insured|llc|entity|corporation/i, (t) => { t.insured.name = "Blue Kettle Bookshop LLC"; t.insured.entity = "Limited liability company"; }),
      p("term", "Policy term starts a week late", "high", /effective|policy (term|period)|date/i, (t) => { t.effective = shift(t.effective, 7); t.expiration = shift(t.expiration, 7); }),
      p("landlord", "Landlord is not an additional insured", "high", /landlord|haywood street holdings|lessor/i, (t) => { t.forms = t.forms.filter((k) => k !== "ai_landlord"); t.interests = []; }),
    ] },
  // ── Commercial umbrella
  { id: "pc-16", lob: "CUMB", carrier: "ICI", kind: "renewal", effectiveIn: -23, issuedIn: -2,
    terms: terms("CUMB", ins("Rocky Fork Excavating, Inc.", "Corporation", "8800 Quarry Haul Road", "Mount Airy, NC 27030", "Site preparation, grading and excavation"), 17600, { forms: ["umb_ai", "umb_waiver"],
      schedules: [underlying(["General liability", "Piedmont Fire & Casualty", "$1,000,000 occurrence / $2,000,000 aggregate"], ["Commercial auto", "Lakeshore Indemnity", "$1,000,000 combined single limit"], ["Employers liability", "Carolina Builders Mutual", "$1,000,000 / $1,000,000 / $1,000,000"])] }),
    planted: [
      p("limits", "Umbrella limits $4,000,000 instead of $5,000,000", "high", /4,000,000/i, (t) => { t.limits.occ = t.limits.agg = t.limits.pai = "$4,000,000"; }),
      cell("underlying-auto", "Underlying auto limit shown as $2,000,000; the client carries $1,000,000", 1, 2, "$2,000,000 combined single limit", "high", /underlying|auto/i),
    ] },
  { id: "pc-17", lob: "CUMB", carrier: "PFC", kind: "renewal", effectiveIn: -30, issuedIn: -4,
    terms: terms("CUMB", ins("Harborview Property Management LLC", "Limited liability company", "12 Front Street, Suite 300", "New Bern, NC 28560", "Property manager for 1,100 apartment units"), 14250, { limits: { occ: "$10,000,000", agg: "$10,000,000", pai: "$10,000,000" }, forms: ["umb_ai"], exclusions: ["x_mold", "x_assault"],
      schedules: [underlying(["General liability", "Granite Ridge Mutual", "$1,000,000 occurrence / $2,000,000 aggregate"], ["Commercial auto", "Granite Ridge Mutual", "$1,000,000 combined single limit"], ["Employers liability", "Piedmont Fire & Casualty", "$500,000 / $500,000 / $500,000"])] }),
    planted: [] },
  { id: "pc-18", lob: "CUMB", carrier: "ASI", kind: "new", effectiveIn: -17, issuedIn: -1,
    notes: "The insured works as a subcontractor to general contractors, so claims by other trades' employees are its main exposure.",
    terms: terms("CUMB", ins("Summit Crane & Rigging, Inc.", "Corporation", "4100 Boom Court", "Kannapolis, NC 28081", "Crane rental with operators, rigging and hoisting"), 42300, { charges: [{ label: "Policy fee", amount: 500 }, { label: "Surplus lines tax (5%)", amount: 2140 }], forms: ["umb_ai", "umb_waiver"], exclusions: ["x_wrap"],
      schedules: [underlying(["General liability", "Ironclad Commercial", "$1,000,000 occurrence / $2,000,000 aggregate"], ["Commercial auto", "Ironclad Commercial", "$1,000,000 combined single limit"], ["Employers liability", "Lakeshore Indemnity", "$1,000,000 / $1,000,000 / $1,000,000"])] }),
    planted: [
      limit("CUMB", "sir", "$25,000", "medium", /retention|retained/i),
      added("x_action", "high", /action[- ]over|employees? of (any )?contractor|injury to employees/i),
      limit("CUMB", "defense", "Inside the limit", "high", /defen[sc]e/i),
    ] },
  // ── Cyber
  { id: "pc-19", lob: "CYB", carrier: "RUM", kind: "renewal", effectiveIn: -25, issuedIn: -3,
    notes: "The practice has multi-factor authentication on email but not yet on its imaging server.",
    terms: terms("CYB", ins("Lakemont Dental Partners, PLLC", "Professional limited liability company", "1600 Glenwood Avenue, Suite 105", "Raleigh, NC 27608", "Four-location dental practice, 38,000 patient records"), 9870, { charges: [{ label: "Policy fee", amount: 200 }, { label: "Surplus lines tax (5%)", amount: 503.5 }], forms: ["cy_depend", "cy_pci", "cy_brick"], exclusions: ["x_unencrypted"] }),
    planted: [
      limit("CYB", "ransom", "$250,000", "high", /ransom|extortion/i),
      limit("CYB", "ret", "$25,000", "medium", /retention|retained/i),
      limit("CYB", "wait", "12 hours", "medium", /waiting|12 hours/i),
      added("x_mfa", "high", /multi-?factor|mfa/i),
    ] },
  { id: "pc-20", lob: "CYB", carrier: "EVA", kind: "new", effectiveIn: -13, issuedIn: -1,
    terms: terms("CYB", ins("Quillfeather Accounting, P.C.", "Professional corporation", "240 Leigh Farm Road, Suite 410", "Durham, NC 27707", "Tax and accounting firm, 14 staff, 6,500 client records"), 3960, { limits: { social: "$500,000", ret: "$5,000" }, forms: ["cy_depend", "cy_brick"], exclusions: ["x_unencrypted"] }),
    planted: [] },
  { id: "pc-21", lob: "CYB", carrier: "EVA", kind: "renewal", effectiveIn: -28, issuedIn: -2,
    terms: terms("CYB", ins("Brightwater Logistics, Inc.", "Corporation", "7300 Distribution Parkway", "Charlotte, NC 28273", "Freight brokerage paying 400 carriers by wire and ACH"), 12480, { limits: { agg: "$3,000,000", breach: "$3,000,000", ransom: "$3,000,000", bi: "$3,000,000", reg: "$3,000,000", social: "$500,000", ret: "$25,000" }, forms: ["cy_depend"], exclusions: [] }),
    planted: [limit("CYB", "social", "$50,000", "high", /social engineering|funds transfer|fraudulent/i)] },
  // ── Homeowners
  { id: "pc-22", lob: "HO", carrier: "KPI", kind: "renewal", effectiveIn: -32, issuedIn: -5,
    notes: "Finished basement with a sump. The roof is 14 years old.",
    terms: terms("HO", ins("Aldous and Wren Pemberton", "Individuals", "49 Dogwood Hollow Lane", "Chapel Hill, NC 27516", "Owner-occupied dwelling, built 1998, finished basement"), 3275, { limits: { dwell: "$612,000", other: "$61,200", pers: "$306,000", use: "$122,400" }, forms: ["ho_backup", "ho_ext"], interests: ["Orange County Mortgage Corp., ISAOA, PO Box 880, Hillsborough, NC 27278 (mortgagee, loan 4471902)"] }),
    planted: [
      added("x_roofacv", "high", /roof/i),
      missing("ho_backup", "high", /back-?up|sump/i),
      p("mortgagee", "Mortgagee loan number 4417902 instead of 4471902", "medium", /mortgagee|loan|44\d+902/i, (t) => { t.interests = t.interests.map((i) => i.replace("4471902", "4417902")); }),
      p("roof-term", "Roof settlement shown as actual cash value", "high", /roof/i, (t) => { t.limits.roof = "Actual cash value for wind and hail"; }),
    ] },
  { id: "pc-23", lob: "HO", carrier: "BHI", kind: "renewal", effectiveIn: -20, issuedIn: -1,
    terms: terms("HO", ins("Teodora Vanterpool", "Individual", "808 Longleaf Court", "Cary, NC 27511", "Owner-occupied dwelling, built 2011"), 2190, { forms: ["ho_backup", "ho_line"], interests: ["Wake Community Credit Union, ISAOA, PO Box 1190, Cary, NC 27512 (mortgagee, loan 88-20417)"] }),
    planted: [] },
  { id: "pc-24", lob: "HO", carrier: "BHI", kind: "new", effectiveIn: -15, issuedIn: -2,
    notes: "The house is four miles from the sound. The quote was chosen for its 1% wind deductible.",
    terms: terms("HO", ins("Casimir Oyelaran", "Individual", "215 Pelican Reach Road", "Morehead City, NC 28557", "Owner-occupied dwelling, built 2016, four miles from the sound"), 4860, { limits: { dwell: "$540,000", other: "$54,000", pers: "$270,000", use: "$108,000" }, forms: ["ho_sched", "ho_ext"],
      schedules: [valuables(["1", "Diamond ring, 1.6 carat, platinum setting, appraised", "$14,500"], ["2", "Cello, German, circa 1910, with bow", "$22,000"], ["3", "Wristwatch, steel, serial 7714-209", "$8,900"])] }),
    planted: [
      limit("HO", "wind", "2% of dwelling limit", "high", /wind|hail/i),
      cell("ring", "Diamond ring scheduled at $4,500 instead of $14,500", 0, 2, "$4,500", "high", /ring|4,500/i),
      p("use", "Loss of use $54,000 instead of $108,000", "medium", /loss of use|living expense|coverage d/i, (t) => { t.limits.use = "$54,000"; }),
    ] },
];

function shift(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const policyCase = (id: string): PolicyCase | undefined => POLICY_CASES.find((c) => c.id === id);

/** The terms submitted and the terms the carrier issued. */
export function policyTerms(c: PolicyCase, effective: string): { submitted: Terms; issued: Terms } {
  const submitted = c.terms(effective), issued = c.terms(effective);
  for (const e of c.planted) e.apply(issued);
  return { submitted, issued };
}
