import type { Lob } from "./types";

// What each line of business covers, and the words three kinds of carrier use for the same limit. The browser
// loads this too; the policy wording is in wording.ts, which only the server needs.

export type LimitDef = {
  key: string;
  label: string;                     // the agency's words, used on submissions and on screen
  alt: [string, string];             // how other carriers print it
  kind: "limit" | "deductible" | "term";
  summary?: boolean;                 // shown in the Summary view of a quote comparison
  std: string;
};

const L = (key: string, kind: LimitDef["kind"], label: string, a: string, b: string, std: string, summary = false): LimitDef => ({ key, kind, label, alt: [a, b], std, summary });

export type Line = { label: string; coverageForm: string; prefix: string; limits: LimitDef[] };

export const LINES: Record<Lob, Line> = {
  GL: {
    label: "General liability", coverageForm: "General Liability Coverage Part (occurrence basis)", prefix: "GL",
    limits: [
      L("occ", "limit", "Each occurrence", "Limit per Occurrence", "Any One Occurrence", "$1,000,000", true),
      L("agg", "limit", "General aggregate", "Policy General Aggregate", "Annual Aggregate, Other Than Products", "$2,000,000", true),
      L("aggper", "term", "General aggregate applies per", "Aggregate Applies", "Basis of General Aggregate", "Policy", true),
      L("pco", "limit", "Products and completed operations aggregate", "Completed Operations and Products Aggregate", "Annual Aggregate, Products/Completed Work", "$2,000,000", true),
      L("pai", "limit", "Personal and advertising injury", "Personal Injury and Advertising Limit", "Any One Person or Organization, Advertising/Personal Injury", "$1,000,000"),
      L("dpr", "limit", "Damage to rented premises", "Rented Premises Damage (any one premises)", "Any One Premises Rented To You", "$100,000"),
      L("med", "limit", "Medical expense, any one person", "Medical Payments per Person", "Any One Person, Medical", "$5,000"),
      L("ded", "deductible", "Deductible per claim", "Per Claim Deductible, BI and PD", "Retained Amount Each Claim", "$1,000", true),
    ],
  },
  CA: {
    label: "Commercial auto", coverageForm: "Business Auto Coverage Part", prefix: "CA",
    limits: [
      L("csl", "limit", "Liability, combined single limit", "Auto Liability, Each Accident", "Any One Accident, Liability", "$1,000,000", true),
      L("autos", "term", "Autos covered for liability", "Covered Autos, Liability", "Liability Applies To", "Any auto", true),
      L("um", "limit", "Uninsured and underinsured motorists", "UM/UIM, Each Accident", "Any One Accident, Uninsured Motorists", "$1,000,000", true),
      L("med", "limit", "Medical payments, each person", "Auto Medical, per Person", "Any One Person, Medical", "$5,000"),
      L("hired", "term", "Hired auto liability", "Hired Autos", "Autos You Hire", "Included"),
      L("nonowned", "term", "Non-owned auto liability", "Non-Owned Autos", "Autos You Do Not Own", "Included"),
      L("comp", "deductible", "Comprehensive deductible", "Deductible, Other Than Collision", "Retained Amount, Comprehensive", "$1,000", true),
      L("coll", "deductible", "Collision deductible", "Deductible, Collision", "Retained Amount, Collision", "$1,000", true),
    ],
  },
  WC: {
    label: "Workers' compensation", coverageForm: "Workers Compensation and Employers Liability Coverage Part", prefix: "WC",
    limits: [
      L("states", "term", "Item 3.A, states covered", "Part One Applies to the Law Of", "States Named in Item 3.A", "NC", true),
      L("other", "term", "Item 3.C, other states", "Part Three Other States Insurance", "States Named in Item 3.C", "All states except ND, OH, WA, WY and states in Item 3.A"),
      L("elacc", "limit", "Employers liability, each accident", "Bodily Injury by Accident, Each Accident", "Part Two, Any One Accident", "$1,000,000", true),
      L("elpol", "limit", "Employers liability, disease, policy limit", "Bodily Injury by Disease, Policy Limit", "Part Two, Disease, All Employees", "$1,000,000", true),
      L("elemp", "limit", "Employers liability, disease, each employee", "Bodily Injury by Disease, Each Employee", "Part Two, Disease, Any One Employee", "$1,000,000", true),
      L("emod", "term", "Experience modification", "Experience Rating Modification", "Applied Experience Factor", "1.00", true),
      L("officers", "term", "Owners and officers", "Proprietors, Partners, Officers", "Officer Election", "Included"),
    ],
  },
  PROP: {
    label: "Commercial property", coverageForm: "Commercial Property Coverage Part", prefix: "CP",
    limits: [
      L("bldg", "limit", "Building, all locations", "Building Coverage, Total", "Sum Insured, Buildings", "$2,400,000", true),
      L("bpp", "limit", "Business personal property, all locations", "Contents Coverage, Total", "Sum Insured, Contents", "$350,000", true),
      L("bi", "limit", "Business income and extra expense", "Loss of Income and Extra Expense", "Sum Insured, Time Element", "$500,000", true),
      L("col", "term", "Causes of loss", "Covered Perils", "Perils Insured", "Special form"),
      L("val", "term", "Valuation", "Basis of Loss Settlement", "Valuation Clause", "Replacement cost", true),
      L("coins", "term", "Coinsurance", "Coinsurance Requirement", "Average Clause", "Waived (agreed value)", true),
      L("aop", "deductible", "Deductible, all other perils", "Property Deductible", "Retained Amount Each Loss", "$5,000", true),
      L("wind", "deductible", "Deductible, wind and hail", "Windstorm or Hail Deductible", "Retained Amount, Wind or Hail", "1% of building limit", true),
    ],
  },
  BOP: {
    label: "Businessowners", coverageForm: "Business Owners Package", prefix: "BP",
    limits: [
      L("bldg", "limit", "Building", "Building Coverage", "Sum Insured, Building", "Not covered (tenant)"),
      L("bpp", "limit", "Business personal property", "Contents Coverage", "Sum Insured, Contents", "$180,000", true),
      L("bi", "term", "Business income", "Loss of Income", "Time Element", "Actual loss sustained, 12 months", true),
      L("occ", "limit", "Liability, each occurrence", "Liability Limit per Occurrence", "Any One Occurrence, Liability", "$1,000,000", true),
      L("agg", "limit", "Liability, general aggregate", "Liability Annual Aggregate", "Annual Aggregate, Liability", "$2,000,000", true),
      L("med", "limit", "Medical expense, any one person", "Medical Payments per Person", "Any One Person, Medical", "$5,000"),
      L("hnoa", "term", "Hired and non-owned auto liability", "Hired/Non-Owned Autos", "Autos You Hire or Do Not Own", "Included"),
      L("aop", "deductible", "Property deductible", "Deductible Each Loss", "Retained Amount Each Loss", "$1,000", true),
    ],
  },
  CUMB: {
    label: "Commercial umbrella", coverageForm: "Commercial Umbrella Liability Policy", prefix: "CU",
    limits: [
      L("occ", "limit", "Each occurrence", "Umbrella Limit per Occurrence", "Any One Occurrence", "$5,000,000", true),
      L("agg", "limit", "Aggregate", "Umbrella Policy Aggregate", "Annual Aggregate", "$5,000,000", true),
      L("pai", "limit", "Personal and advertising injury", "Personal Injury and Advertising Limit", "Any One Person or Organization", "$5,000,000"),
      L("sir", "deductible", "Self-insured retention", "Retention, Each Occurrence", "Retained Limit", "$10,000", true),
      L("defense", "term", "Defense costs", "Defense Expense", "Treatment of Defense Costs", "Outside the limit", true),
      L("follow", "term", "Coverage basis", "Form of Coverage", "Coverage Basis", "Follows the primary policies"),
    ],
  },
  CYB: {
    label: "Cyber liability", coverageForm: "Cyber Liability and Breach Response Policy (claims made)", prefix: "CY",
    limits: [
      L("agg", "limit", "Policy aggregate", "Maximum Policy Aggregate", "Aggregate, All Insuring Agreements", "$1,000,000", true),
      L("breach", "limit", "Breach response costs", "Incident Response Expense", "Notification and Forensics", "$1,000,000", true),
      L("ransom", "limit", "Ransomware and extortion", "Cyber Extortion Loss", "Extortion Payments and Expense", "$1,000,000", true),
      L("social", "limit", "Funds transfer and social engineering", "Social Engineering Fraud", "Fraudulent Instruction", "$250,000", true),
      L("bi", "limit", "Business interruption", "Network Business Interruption", "Loss of Income, System Outage", "$1,000,000", true),
      L("wait", "term", "Business interruption waiting period", "Waiting Period", "Time Retention", "8 hours"),
      L("reg", "limit", "Regulatory fines and penalties", "Regulatory Proceedings", "Regulatory Defense and Penalties", "$1,000,000"),
      L("retro", "term", "Retroactive date", "Prior Acts Coverage", "Retroactive Date", "Full prior acts"),
      L("ret", "deductible", "Retention, each claim", "Each Incident Retention", "Retained Amount Each Claim", "$10,000", true),
    ],
  },
  HO: {
    label: "Homeowners", coverageForm: "Homeowners Coverage Part, Broad Protection", prefix: "HO",
    limits: [
      L("dwell", "limit", "Coverage A, dwelling", "Your Home", "Sum Insured, Residence", "$485,000", true),
      L("other", "limit", "Coverage B, other structures", "Detached Structures", "Sum Insured, Other Structures", "$48,500"),
      L("pers", "limit", "Coverage C, personal property", "Your Belongings", "Sum Insured, Contents", "$242,500", true),
      L("use", "limit", "Coverage D, loss of use", "Additional Living Expense", "Sum Insured, Loss of Use", "$97,000"),
      L("liab", "limit", "Coverage E, personal liability", "Personal Liability, Each Event", "Any One Occurrence, Liability", "$500,000", true),
      L("med", "limit", "Coverage F, medical payments", "Guest Medical, Each Person", "Any One Person, Medical", "$5,000"),
      L("roof", "term", "Roof settlement", "How We Settle Roof Losses", "Roof Valuation", "Replacement cost", true),
      L("aop", "deductible", "Deductible, all other perils", "Home Deductible", "Retained Amount Each Loss", "$2,500", true),
      L("wind", "deductible", "Deductible, wind and hail", "Windstorm or Hail Deductible", "Retained Amount, Wind or Hail", "1% of dwelling limit", true),
    ],
  },
};

export const limitDef = (lob: Lob, key: string): LimitDef | undefined => LINES[lob].limits.find((l) => l.key === key);
