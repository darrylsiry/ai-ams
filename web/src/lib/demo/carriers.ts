// The fictional carriers behind the demo documents. Each has its own look and its own words for the same
// limit, because that is what makes reading real carrier documents hard.

export type Style = {
  font: "sans" | "serif" | "mono";
  color: [number, number, number];
  layout: "boxed" | "ruled" | "banded";
  masthead: "band" | "center" | "left";
  vocab: 0 | 1 | 2;                                 // which column of a limit's labels it prints
  money: "dollar" | "plain" | "usd";
  dates: "us" | "long";
  caps: boolean;                                    // prints the named insured in capitals
};

export type Carrier = { code: string; name: string; short: string; admitted: boolean; address: string; underwriter: string; email: string; style: Style };

const c = (code: string, name: string, short: string, admitted: boolean, address: string, underwriter: string, domain: string, style: Style): Carrier =>
  ({ code, name, short, admitted, address, underwriter, email: `policyservices@${domain}.example`, style });

export const CARRIERS: Record<string, Carrier> = Object.fromEntries([
  c("GRM", "Granite Ridge Mutual Insurance Company", "Granite Ridge", true, "400 Quarry Road, Asheville, NC 28801", "Dale Whitcomb", "graniteridgemutual", { font: "serif", color: [0.1, 0.32, 0.24], layout: "boxed", masthead: "center", vocab: 0, money: "dollar", dates: "us", caps: true }),
  c("PFC", "Piedmont Fire & Casualty Company", "Piedmont Fire", true, "1150 Foundry Street, Greensboro, NC 27401", "Renata Coburn", "piedmontfc", { font: "sans", color: [0.55, 0.12, 0.14], layout: "banded", masthead: "band", vocab: 1, money: "dollar", dates: "long", caps: false }),
  c("ICI", "Ironclad Commercial Insurance Company", "Ironclad", true, "77 Harbor Works, Baltimore, MD 21224", "Owen Pratt", "ironcladcommercial", { font: "mono", color: [0.2, 0.22, 0.26], layout: "ruled", masthead: "left", vocab: 2, money: "plain", dates: "us", caps: true }),
  c("ASI", "Atlas Specialty Insurance Company", "Atlas Specialty", false, "9 Meridian Plaza, Atlanta, GA 30303", "Priya Venkat", "atlasspecialty", { font: "serif", color: [0.08, 0.16, 0.36], layout: "ruled", masthead: "band", vocab: 2, money: "usd", dates: "long", caps: false }),
  c("LSI", "Lakeshore Indemnity Company", "Lakeshore", true, "2200 Pier Avenue, Milwaukee, WI 53202", "Helen Osei", "lakeshoreindemnity", { font: "sans", color: [0.04, 0.38, 0.45], layout: "ruled", masthead: "left", vocab: 0, money: "dollar", dates: "us", caps: false }),
  c("CBM", "Carolina Builders Mutual", "Carolina Builders", true, "615 Longleaf Drive, Raleigh, NC 27609", "Tom Arceneaux", "carolinabuildersmutual", { font: "sans", color: [0.6, 0.34, 0.06], layout: "boxed", masthead: "center", vocab: 1, money: "dollar", dates: "us", caps: true }),
  c("EVA", "Evergreen Assurance Company", "Evergreen", true, "18 Conifer Way, Portland, OR 97205", "Mina Takahashi", "evergreenassurance", { font: "sans", color: [0.12, 0.42, 0.26], layout: "banded", masthead: "left", vocab: 1, money: "dollar", dates: "long", caps: false }),
  c("RUM", "Redline Underwriting Managers", "Redline", false, "540 Battery Street, San Francisco, CA 94111", "Jordan Achebe", "redlineum", { font: "mono", color: [0.66, 0.1, 0.1], layout: "boxed", masthead: "band", vocab: 2, money: "usd", dates: "us", caps: false }),
  c("BHI", "Blue Harbor Insurance Company", "Blue Harbor", true, "31 Lighthouse Lane, Wilmington, NC 28401", "Grace Ellery", "blueharborins", { font: "sans", color: [0.1, 0.3, 0.58], layout: "banded", masthead: "band", vocab: 0, money: "dollar", dates: "long", caps: false }),
  c("KPI", "Keystone Preferred Insurance", "Keystone Preferred", true, "808 Arch Street, Philadelphia, PA 19107", "Victor Lindqvist", "keystonepreferred", { font: "serif", color: [0.34, 0.16, 0.42], layout: "boxed", masthead: "left", vocab: 1, money: "dollar", dates: "us", caps: true }),
  c("SNI", "Summit National Insurance Company", "Summit National", true, "1 Summit Center, Denver, CO 80202", "Asha Raman", "summitnational", { font: "serif", color: [0.16, 0.24, 0.32], layout: "ruled", masthead: "center", vocab: 2, money: "dollar", dates: "long", caps: false }),
].map((x) => [x.code, x]));
