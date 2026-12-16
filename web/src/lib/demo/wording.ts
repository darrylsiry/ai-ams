import type { Lob } from "./types";

// The wording the demo policies are printed with. Written from scratch in plain language for this demo:
// it isn't taken or adapted from ISO, NCCI, ACORD or any carrier's forms. Keep it that way. This repository
// is public, and the standard forms are copyrighted.

export type Section = { title: string; paras: string[] };

export const BODY: Record<Lob, Section[]> = {
  GL: [
    { title: "What we cover", paras: [
      "If someone claims that your business hurt them or damaged their property, we pay the damages you are found to owe, up to the limits in the Declarations. The event must happen in the United States, its territories or Canada, and the harm must take place while this policy is in force.",
      "We choose and pay the lawyers who answer the claim, even one with no merit, and we decide whether to settle it. Once a limit has been spent on settlements or judgments, our defense under that limit stops.",
      "We also cover claims of libel, slander, false arrest or use of another company's advertising idea. If a visitor is hurt at your premises or job site, we pay their medical bills up to the medical limit without asking who was to blame."] },
    { title: "What we do not cover", paras: [
      "Some losses belong under another policy or cannot be insured. We do not pay for harm you meant to cause, injuries to your own workers, benefits owed under a workers' compensation or unemployment statute, the use of aircraft, boats or motor vehicles, acts of war, or pollution other than smoke from an accidental fire.",
      "We do not pay to redo your own faulty work, to replace your own product, or for items people leave in your care. If a subcontractor did the work that failed, the damage it causes to your finished project is covered."] },
    { title: "How the limits work", paras: [
      "Each limit in the Declarations is a ceiling. It stays the same however many people make claims or are insured. Claims about finished work and products count against their own yearly total. Everything else counts against the general aggregate.",
      "The Declarations say how the general aggregate applies. If it is shown for each project or each location, every one has a full aggregate of its own. If it is shown for the policy, all of your jobs draw on a single amount for the year."] },
    { title: "Who is protected", paras: [
      "This policy protects the business named in the Declarations. It also protects the owners, members, managers, officers and directors while they run the business, and employees while they do their jobs. Anyone else is protected only if an endorsement says so."] },
    { title: "Your deductible", paras: [
      "You bear the first part of every claim, in the amount the Declarations show. If we pay that part to close a claim, we will bill you for it and you agree to repay us."] },
  ],
  CA: [
    { title: "Which vehicles are covered", paras: [
      "The Declarations say which vehicles each coverage applies to. Any auto means every vehicle your business uses, whether you own it, rent it, borrow it or send an employee out in their own. Scheduled autos means the vehicles listed in the Schedule of Covered Autos. If you buy a vehicle mid-term, call us within thirty days and we will add it from the day you bought it."] },
    { title: "Liability", paras: [
      "When a covered vehicle is in a crash and your business is held responsible for someone's injury or damaged property, we pay what is owed up to the limit for one accident. We also defend the lawsuit and choose when to settle.",
      "The limit for one accident is the same whether one vehicle or several were involved, and however many people were hurt."] },
    { title: "What liability leaves out", paras: [
      "Liability coverage leaves out harm caused on purpose, injuries to your own employees on the job, benefits owed under a workers' compensation statute, cargo and other property you are hauling or looking after, loading done with equipment that is not part of the vehicle, and racing or stunt driving."] },
    { title: "Damage to your vehicles", paras: [
      "Collision coverage repairs a covered vehicle that hits something or rolls over. Comprehensive coverage handles nearly everything else, such as theft, fire, hail, flood and striking an animal. We pay for the repair or for what the vehicle was worth just before the loss, whichever costs less.",
      "Your deductible comes off each payment. It is the amount beside the vehicle in the Schedule of Covered Autos, or the amount in the Declarations if the schedule shows none."] },
    { title: "After a crash", paras: [
      "Get help for anyone who is hurt. Call the police if the law requires it or a vehicle was stolen. Tell us or your agent the same day if you can, with the driver's name, the place and time, and how to reach the other people and any witnesses. Let us look at the damage before repairs begin."] },
  ],
  WC: [
    { title: "Part One: benefits for injured workers", paras: [
      "When an employee is hurt on the job, or falls ill because of working conditions, we pay the medical care, lost wages and other benefits that state law says you owe. An injury counts if it happens during the policy period. An illness counts if the employee's final exposure at work was during the policy period.",
      "This part follows the laws of the states in Item 3.A of the Information Page, and only those states. We handle and pay for the defense of any benefit claim."] },
    { title: "Part Two: lawsuits by workers", paras: [
      "Sometimes an injured worker, or a family member, sues an employer outside the benefit system. This part pays the damages and legal costs of such a suit when the work was in an Item 3.A state. Item 3.B shows three limits: one for each accident, one for each employee with a disease caused by work, and one for all disease claims in the year."] },
    { title: "Part Three: work in other states", paras: [
      "If your work takes you into a state listed in Item 3.C after this policy starts, we cover you there as though the state were in Item 3.A. Tell us promptly. If you already had work in a state when the policy began and it was not in Item 3.A, call us in the first thirty days or there is no coverage for it."] },
    { title: "Part Four: when someone is hurt", paras: [
      "Get the employee medical care first. Then report the injury to us the same day, with the names of everyone who saw it, and send us any letter or court paper you receive about it."] },
    { title: "Part Five: your premium", paras: [
      "The premium you have paid is an estimate built on the payroll and job classifications in Item 4. After the policy ends we review your payroll records, work out the final premium, and send a refund or bill the difference. Please keep payroll records by job type for three years."] },
  ],
  PROP: [
    { title: "What is insured", paras: [
      "We insure the buildings and business contents listed in the Declarations against sudden physical damage at the addresses shown. A building includes its built-in equipment and any addition that is finished. Contents include stock, furniture, machines and supplies, inside the building or on its grounds.",
      "Cash, securities, live animals, land, crops, pavement, underground work and road vehicles are not insured here."] },
    { title: "Which causes are covered", paras: [
      "Special form, when the Declarations show it, means that any cause of sudden damage is covered except those the policy rules out. The policy rules out flood and surface water, sewer back-up, earthquake and other ground movement, war, nuclear events, orders of a public authority, outages that begin off your premises, slow leaks, and gradual problems such as rust, rot and wear."] },
    { title: "Lost income", paras: [
      "If covered damage forces you to slow down or close, we replace the profit you would have made and pay the bills that continue, for as long as repairs should reasonably take. We also pay sensible extra costs that help you stay open, such as a temporary location."] },
    { title: "How we work out a payment", paras: [
      "We may repair, replace or pay for what was damaged. If the Declarations show replacement cost, we pay today's price for new materials of similar quality once the work is done. If they show actual cash value, we subtract for age and wear.",
      "A coinsurance percentage in the Declarations is the share of the property's value you have agreed to insure. If your limit falls short of that share, we pay a smaller part of each loss. If the Declarations show coinsurance as waived, there is no such reduction."] },
    { title: "Lenders", paras: [
      "A lender named in the Declarations is paid along with you for building losses, up to what it is owed, and keeps that protection even if it has begun to foreclose. We give it ten days' warning before ending the policy for unpaid premium. A lender that is not named has no rights here."] },
  ],
  BOP: [
    { title: "Section I: your property", paras: [
      "We insure your building, if one is shown, and your business contents against sudden physical damage from any cause the policy does not rule out. Contents include things you own for the business, customers' items you are looking after, and improvements you have paid for in rented space.",
      "If covered damage shuts you down, we replace the income you lose while repairs are made. Unless the Declarations show a dollar limit or another period, this lasts up to twelve months."] },
    { title: "Property we do not pay for", paras: [
      "We do not pay for flood, earthquake, sewer back-up, war, nuclear events, wear and tear, theft by owners or staff, or an outage that begins off your premises. Refrigerated stock that spoils, and sewer back-up, are covered only if an endorsement adds them."] },
    { title: "Section II: claims against you", paras: [
      "If a member of the public is hurt, or their property is damaged, because of your business, we defend you and pay the damages you owe up to the limit. We also cover libel, slander and similar claims, and medical bills for visitors up to the medical limit, whoever was at fault.",
      "This section leaves out intentional harm, professional mistakes, injuries to your own staff, pollution, and vehicles, apart from the hired and non-owned coverage shown in the Declarations."] },
    { title: "Section III: rules for both sections", paras: [
      "The limits do not grow with the number of claims or insured people. We pay a loss once, even if two coverages could apply to it. Tell us about any loss or claim quickly, keep damaged items for us to see, and help us with our questions."] },
  ],
  CUMB: [
    { title: "How this policy works", paras: [
      "This policy sits on top of the liability policies in the Schedule of Underlying Insurance. When a covered claim uses up the limit of one of them, we pay the rest, up to the limits in the Declarations.",
      "If a claim is covered here but by none of the policies beneath, you pay the self-insured retention first and we pay from there. In that case, or once a policy beneath has paid out its limit, we take over the defense."] },
    { title: "Keeping the policies beneath in force", paras: [
      "Keep every policy in the Schedule in force, with the limits listed. If one lapses or its limits drop, we pay only what we would have paid if it had been kept up, and the gap is yours."] },
    { title: "What we do not cover", paras: [
      "We do not cover workers' compensation benefits, repair of your own work or product, employment disputes, asbestos, lead, silica, nuclear events or war. Pollution is covered only if a policy beneath covers it. On every other question we follow the wording of the policies beneath."] },
    { title: "How the limits work", paras: [
      "The occurrence limit is the most we pay for one event. The aggregate is the most we pay in the policy year, except that auto claims do not count toward it. If the Declarations show defense costs outside the limit, our legal bills do not use up the limit. If they show them inside the limit, they do."] },
    { title: "Working together on a claim", paras: [
      "Tell us early about any claim that could reach this policy. We may appeal a judgment at our own cost. If you or an insurer beneath us becomes insolvent, we still owe what we would have owed, and no more."] },
  ],
  CYB: [
    { title: "Your own losses", paras: [
      "When you discover a security incident during the policy period and report it, we pay for the people who help you respond: investigators, lawyers, a call center, the letters to those affected, and up to two years of credit monitoring for them.",
      "If someone threatens your systems or data, we pay the cost of dealing with the threat, and a ransom if we agree to it first. If an incident takes your systems down, we replace the income you lose once the waiting period in the Declarations has passed.",
      "If an employee is tricked by a message that seems to come from a client, vendor or officer and sends your money to a thief, we pay the loss up to the social engineering limit."] },
    { title: "Claims by others", paras: [
      "If people or companies claim that you exposed their information, passed on malicious code or locked them out of a system, we defend you and pay what you owe. We also pay fines from a regulator where the law lets us."] },
    { title: "When a claim has to be made", paras: [
      "This is a claims made policy. It covers claims that first reach you, and incidents you first discover, while it is in force. If the Declarations show a retroactive date, mistakes made before that date are not covered. If the policy ends, you have sixty days to buy extra time for reporting claims."] },
    { title: "What we do not cover", paras: [
      "We do not cover physical injury or damaged property, making your systems better than they were, failure of the public power, phone or internet networks, war other than cyber terrorism, promises you made in a contract that go beyond the law, or dishonesty by your owners."] },
    { title: "Retention and working with us", paras: [
      "You pay the retention in the Declarations once for each incident, however many claims follow from it. Use the lawyers and investigators on our list unless we agree to others. Talk to us before you accept blame or pay a demand."] },
  ],
  HO: [
    { title: "Your home and belongings", paras: [
      "We insure the house at the address in the Declarations, anything attached to it, and building materials on site for a repair. We insure sheds, fences and detached garages as other structures. Your belongings are insured at home and wherever you take them.",
      "If covered damage means you cannot live at home, we pay the extra cost of living somewhere similar while it is repaired."] },
    { title: "Which causes are covered", paras: [
      "The house and other structures are insured against any sudden physical damage the policy does not rule out. Belongings are insured against the causes most families worry about: fire, lightning, wind, hail, smoke, theft, vandalism, vehicles, falling objects, the weight of snow, burst or frozen pipes, and power surges."] },
    { title: "What we do not cover", paras: [
      "We do not cover flood, earthquake and other ground movement, water that comes back up a drain unless an endorsement adds it, outages that begin away from your home, neglect, war, nuclear events, or damage you cause on purpose."] },
    { title: "How we work out a payment", paras: [
      "If your home is insured for at least four fifths of what it would cost to rebuild, we pay the full cost of repair. We pay the depreciated value first and the rest when the work is finished. The Declarations say how we settle damage to the roof covering."] },
    { title: "Claims against you", paras: [
      "If someone is hurt at your home, or you accidentally injure a person or damage their property elsewhere, we defend you and pay what you owe up to the personal liability limit. We pay a guest's medical bills up to the medical limit whoever was at fault. Running a business, driving a motor vehicle and deliberate harm are not covered."] },
  ],
};

/** Conditions printed in every demo policy. */
export const COMMON_CONDITIONS: Section[] = [
  { title: "Ending the policy early", paras: [
    "You can end this policy on any future date by writing to us. We can end it only for a reason the law allows. We will write to you ten days ahead if the reason is unpaid premium, and thirty days ahead for any other reason. We refund premium for the days you did not use."] },
  { title: "Changing the policy", paras: [
    "What we have agreed is all in this policy and its endorsements. The business or person named first in the Declarations can ask us for a change. A change counts only when we issue an endorsement for it."] },
  { title: "Visits and records", paras: [
    "We may visit your premises or job sites, and ask to see records that affect your premium, while the policy is in force and for three years afterward. A visit is for our own purposes. It is not a promise that a place is safe or meets a code."] },
  { title: "Paying the premium", paras: [
    "The business or person named first in the Declarations pays the premium and receives any refund. Where the premium depends on payroll, sales or vehicles, the amount shown is a deposit that we adjust after the policy ends."] },
  { title: "Passing on rights", paras: [
    "You need our written agreement to hand this policy to someone else. If we pay a claim that another party caused, we may recover the money from that party in your place, unless an endorsement says we will not."] },
  { title: "Telling us about a loss", paras: [
    "Call us or your agent as soon as you learn of something that could lead to a claim. Tell us what happened, where and when, who was hurt, and who saw it. Our claims line is open at all hours."] },
  { title: "Disagreements", paras: [
    "Before anyone sues us over this policy, they must have done what it asks of them. A person with a claim against you can collect from us once a court has decided the amount or we have agreed to it in writing, up to the limit that applies."] },
];

/** Notices and forms every demo policy carries whatever was asked for. Not differences. */
export const STANDARD_FORMS: { title: string; text: string }[] = [
  { title: "Common Policy Conditions", text: "" },
  { title: "North Carolina Changes, Ending or Not Renewing the Policy", text: "This notice applies to customers in North Carolina. Once the policy has been in force for sixty days, we can end it mid-term only for unpaid premium, a serious misstatement on the application, a major change in the risk, or another reason state law allows. If we decide not to renew, we will write to you at least forty-five days before the policy runs out." },
  { title: "Trade Sanctions Notice", text: "United States trade sanctions sometimes forbid an insurer from paying a claim or covering a person or place. Where they do, we must obey them. We send this notice with every policy, and it changes nothing else in yours." },
];
