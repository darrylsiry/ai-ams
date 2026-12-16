// Endorsements the demo quotes and policies carry. `ask` is how the agency words it on a submission,
// `title` is how the carrier prints it, and `text` is the wording. All of it, the numbers included, is made
// up for this demo and written in plain language; see wording.ts for why none may come from standard forms.

export type Form = { no: number; title: string; ask: string; text: string[] };

const f = (no: number, title: string, ask: string, ...text: string[]): Form => ({ no, title, ask, text });

export const FORMS: Record<string, Form> = {
  // ── Liability: coverage given
  ai_ongoing: f(1101, "Blanket Additional Insured, Ongoing Operations", "Blanket additional insured for ongoing operations, where required by written contract",
    "When a written contract says you must name an owner, contractor or other party on this policy, that party is protected here for claims caused by the work you are doing for them. You do not need to ask us each time.",
    "This protection runs while your work for them is under way. Protection for claims that come after a job is finished is given by a separate endorsement."),
  ai_completed: f(1102, "Blanket Additional Insured, Completed Operations", "Blanket additional insured for completed operations, where required by written contract",
    "When a written contract says a party must stay on your policy after the job is done, that party is protected here for claims caused by your finished work for them. The protection lasts as long as the contract asks."),
  ai_landlord: f(1103, "Additional Insured, Landlord or Property Manager", "Landlord as additional insured (named in the interests section)",
    "The landlord or property manager listed under Additional Interests in the Declarations is protected by this policy for claims that come from your use of the space you rent from them."),
  waiver: f(1104, "Blanket Waiver of Subrogation", "Blanket waiver of subrogation, where required by written contract",
    "If a written contract signed before a loss says you give up the right to recover from another party, we give up that right too. We will not ask that party to repay what we spend on the claim."),
  primary: f(1105, "Primary and Noncontributory Coverage", "Primary and noncontributory wording, where required by written contract",
    "If a written contract requires it, this policy pays first for a party you have added as an additional insured, and we will not ask that party's own insurer to share the cost."),
  snow: f(1120, "Snow and Ice Removal Coverage", "Snow and ice removal operations included",
    "Clearing snow and ice from lots, walkways and drives for your customers is part of the operations this policy insures. Claims from that work, during a storm or after it, are covered up to the policy limits."),
  // ── Auto
  auto_ai: f(2101, "Blanket Additional Insured, Covered Autos", "Blanket additional insured for auto liability, where required by written contract",
    "When a written contract says you must add a party to your auto coverage, that party is protected for liability claims that come from your use of a covered auto."),
  auto_rental: f(2110, "Rental Reimbursement", "Rental reimbursement, $75 a day for 30 days",
    "While a covered auto is off the road because of a covered loss, we pay for a rental, up to $75 a day for as long as 30 days."),
  auto_towing: f(2111, "Towing and Roadside Labor", "Towing and labor, $250 per disablement",
    "If a covered auto breaks down or is disabled, we pay for the tow and for labor at the roadside, up to $250 each time."),
  auto_lease: f(2112, "Loan and Lease Gap", "Loan and lease gap for financed vehicles",
    "If a financed or leased vehicle is a total loss and you owe more than it was worth, we pay the lender or leasing company the difference."),
  // ── Workers' compensation
  wc_waiver: f(3101, "Blanket Waiver of Subrogation, Workers Compensation", "Blanket waiver of subrogation, where required by written contract",
    "If a written contract for your work requires it, we will not ask the other party to that contract to repay the benefits we give your injured employees."),
  wc_volunteer: f(3102, "Voluntary Compensation", "Voluntary compensation for employees not subject to the law",
    "Some workers fall outside the workers' compensation statute. If one of them is hurt working for you, we offer the same benefits the statute would have given, in exchange for a release of claims against you."),
  // ── Property
  equip: f(4101, "Equipment Breakdown", "Equipment breakdown",
    "We cover the sudden breakdown of boilers, electrical systems, motors, refrigeration and similar equipment, and the damage it causes, up to the limits of this policy."),
  ordlaw: f(4102, "Ordinance or Law", "Ordinance or law: undamaged portion included, $250,000 demolition and increased cost",
    "After a covered loss, building codes may make you tear down sound parts of the structure or rebuild to a newer standard. We pay the value of the undamaged portion that must come down, within the building limit, and up to $250,000 in all for demolition and the increased cost of building to code."),
  spoilage: f(4103, "Refrigerated Stock Spoilage", "Spoilage of refrigerated stock, $25,000",
    "If refrigeration fails or the power goes out, on your premises or away from them, we pay up to $25,000 for stock that spoils as a result."),
  backup: f(4104, "Water Back-Up and Sump Overflow", "Water back-up and sump overflow, $25,000",
    "We pay up to $25,000 for damage from water that comes back up a drain or sewer line, or from a sump that overflows because its pump fails or cannot keep up."),
  utility: f(4105, "Utility Services Interruption", "Utility services interruption, $50,000",
    "If damage at a utility company's facility cuts off your water, power or communications, we pay up to $50,000 for the property damage and lost income that follow."),
  vet_pl: f(4120, "Veterinarians Professional Liability", "Veterinarians professional liability, $1,000,000 each claim",
    "Section II also covers claims that an animal was harmed by a mistake in veterinary care given by you or your staff. We pay up to $1,000,000 for each claim."),
  // ── Umbrella
  umb_ai: f(5101, "Additional Insureds Follow the Policies Beneath", "Additional insureds follow the primary policies",
    "Anyone who is an additional insured on a policy beneath this one is an additional insured here as well."),
  umb_waiver: f(5102, "Waiver of Subrogation Follows the Policies Beneath", "Waiver of subrogation follows the primary policies",
    "If you gave up the right to recover from another party and a policy beneath this one honors that, so do we."),
  // ── Cyber
  cy_depend: f(6101, "Dependent Business Interruption", "Dependent business interruption for outages at vendors, full limit",
    "If a vendor you rely on has an outage and your business stops because of it, we replace your lost income as though the outage were your own, up to the full business interruption limit."),
  cy_brick: f(6102, "Hardware Replacement (Bricking)", "Replacement of hardware damaged by malicious code (bricking)",
    "If malicious code leaves a computer or other device beyond repair, we pay the reasonable cost of a replacement."),
  cy_pci: f(6103, "Payment Card Assessments", "Payment card (PCI) assessments",
    "If payment card data is exposed, we pay the fines, assessments and card replacement charges your card processor bills to you, up to the policy aggregate."),
  // ── Home
  ho_sched: f(7101, "Scheduled Personal Property", "Scheduled personal property as listed",
    "The items in the Schedule of Personal Property are insured for loss or damage anywhere in the world, with no deductible, up to the amount listed for each."),
  ho_backup: f(7102, "Household Water Back-Up and Sump Overflow", "Water back-up and sump overflow, $15,000",
    "We pay up to $15,000 for damage from water that comes back up a household drain or sewer line, or from a sump that overflows. The deductible for all other perils applies."),
  ho_ext: f(7103, "Extended Replacement Cost, Dwelling", "Extended replacement cost, 25% above Coverage A",
    "If rebuilding your home after a covered loss costs more than the Coverage A limit, we pay up to 25% above that limit."),
  ho_line: f(7104, "Service Line Coverage", "Service line coverage, $10,000",
    "If a water, sewer, gas or power line you own on your property fails, we pay up to $10,000 to dig it up and repair it."),

  // ── Coverage taken away or made conditional
  x_residential: f(1301, "Exclusion, Residential Construction Operations", "Residential construction exclusion",
    "We do not cover claims of any kind that come from work on homes: houses, townhomes, condominiums or apartments, whatever their height.",
    "This applies to work in progress and to work already finished, by you or by anyone you hired."),
  x_height: f(1302, "Exclusion, Work Above Three Stories", "Height restriction: no work above three stories",
    "We do not cover claims from work done more than three stories, or thirty-six feet, above the ground, whichever is lower."),
  x_subwarranty: f(1303, "Subcontractor Insurance Warranty", "Subcontractor warranty: certificates and matching limits required",
    "Before any subcontractor starts work, you must collect a certificate showing at least $1,000,000 of general liability insurance and a signed agreement that the subcontractor will protect you from claims. If you have not, we do not cover claims that come from that subcontractor's work."),
  x_action: f(1304, "Exclusion, Injury to Workers of Contractors (Action Over)", "Action-over exclusion: injury to employees of contractors",
    "We do not cover claims for injury to a worker employed by any contractor or subcontractor on a job you are part of. This includes a claim passed to you by an owner or another contractor that the injured worker has sued."),
  x_eifs: f(1305, "Exclusion, Exterior Insulation and Finish Systems", "Exterior insulation and finish systems (EIFS) exclusion",
    "We do not cover claims about exterior insulation and finish systems, often called synthetic stucco, whether you designed, supplied, installed or repaired them."),
  x_mold: f(1306, "Exclusion, Fungi and Bacteria", "Fungi and bacteria exclusion",
    "We do not cover claims involving mold, mildew, other fungi or bacteria in a building, or the cost of testing for them or cleaning them up."),
  x_prof: f(1307, "Exclusion, Contractors Professional Liability", "Contractors professional liability exclusion",
    "We do not cover claims that come from design, engineering or surveying services you provide or hire out."),
  x_earth: f(1308, "Exclusion, Subsidence and Earth Movement", "Subsidence exclusion",
    "We do not cover claims caused by soil that sinks, slides, swells or settles, even if your work played a part."),
  x_assault: f(1309, "Exclusion, Assault and Battery", "Assault and battery exclusion",
    "We do not cover claims that come from a fight, an assault or a battery, or a claim that you should have prevented one."),
  x_liquor: f(1310, "Exclusion, Liquor Liability", "Liquor liability exclusion",
    "We do not cover claims that someone was hurt because you sold, served or gave alcohol to any person."),
  x_wrap: f(1311, "Exclusion, Projects Insured Under a Wrap-Up Program", "Wrap-up exclusion",
    "We do not cover claims from your work on a project where the owner or general contractor has arranged one insurance program for everyone on the site."),
  x_driver: f(2301, "Named Driver Exclusion", "Named driver exclusion",
    "There is no coverage of any kind while a covered auto is driven by someone listed in the Declarations as an excluded driver, with or without your permission."),
  x_radius: f(2302, "Radius of Operations Limitation, 100 Miles", "Radius restriction: 100 miles from the garaging address",
    "Comprehensive and collision coverage stop when a covered auto is more than one hundred miles from its garaging address in the Schedule of Covered Autos."),
  x_protect: f(4301, "Protective Safeguards Condition", "Protective safeguards condition: sprinklers and central station alarm",
    "You must keep the sprinkler system and the monitored fire and burglar alarm working at all times. If you know that either one is shut off or out of order and do not tell us, we do not pay for a fire or theft that follows."),
  x_vacancy: f(4302, "Vacancy Limitation, 31 Days", "Vacancy limitation: 31 days",
    "If a building has been empty for more than thirty-one days in a row, we do not pay for vandalism, theft, broken glass, water damage or sprinkler leaks there, and we pay 15% less for any other covered loss."),
  x_ucrane: f(5301, "Exclusion, Residential and Habitational Projects", "Residential and habitational project exclusion",
    "We do not cover claims from work on houses, apartments, condominiums, dormitories or any other place people live, even if a policy beneath this one does."),
  x_mfa: f(6301, "Multi-Factor Authentication Condition", "Multi-factor authentication condition on remote access and email",
    "You must have multi-factor authentication switched on for remote access, all email accounts and all administrator accounts. If it was not on when an incident happened, we pay nothing for that incident."),
  x_unencrypted: f(6302, "Exclusion, Unencrypted Portable Devices", "Unencrypted portable device exclusion",
    "We do not pay for an incident that begins with a lost or stolen laptop, phone or storage device if the personal information on it was not encrypted."),
  x_ransomcoins: f(6303, "Ransomware Coinsurance, 50 Percent", "Ransomware coinsurance: insured bears 50%",
    "After the retention, you pay half of every ransomware loss, including the ransom and your lost income. We pay the other half."),
  x_roofacv: f(7301, "Roof Covering Settled at Actual Cash Value, Wind and Hail", "Roof surfacing settled at actual cash value for wind and hail",
    "When wind or hail damages your roof covering, we pay what the covering was worth at the time, after subtracting for its age and condition. We do not pay the full price of a new roof."),
  x_cosmetic: f(7302, "Exclusion, Cosmetic Roof Damage", "Cosmetic roof damage exclusion",
    "We do not pay for hail marks that change how a roof looks but do not let water in or shorten its useful life."),
  x_dog: f(7303, "Exclusion, Animal Liability", "Animal liability exclusion",
    "We do not cover injury or damage caused by any animal you own or look after, at home or anywhere else. This applies to personal liability and to medical payments."),
};

/** The form number a carrier prints: its own prefix and edition date, so no two carriers match. */
export function formNumber(carrier: string, prefix: string, key: string): string {
  const n = FORMS[key]?.no ?? 0;
  const seed = carrier.charCodeAt(0) + carrier.charCodeAt(1);
  return `${carrier} ${prefix} ${String(n).padStart(4, "0")} (${String(((seed + n) % 12) + 1).padStart(2, "0")} ${20 + ((seed + n) % 6)})`;
}
