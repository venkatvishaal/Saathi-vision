// Government schemes she may fit. Code decides from saved official documents; src/rules/sources/sources.md lists them.
// A fact those documents do not settle gives need_info, never a guess.
import type { CheckSchemes, SchemeAnswer } from "@/contracts";

type Source = Pick<SchemeAnswer, "sourceTitle" | "sourceUrl" | "page" | "readOn">;
/** One official fact: where it is, the exact words, and the saved text copy that holds them. */
export interface Fact extends Source { quote: string; textFile: string }

const SHISHU_LIMIT_PAISE = 5_000_000; // Rs 50,000, "up to", so the limit itself is allowed

const mudra = {
  sourceTitle: "11 Years of Pradhan Mantri MUDRA Yojana (Press Information Bureau)",
  sourceUrl: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/apr/doc202648842601.pdf",
  readOn: "2026-12-31", textFile: "mudra-11-years-2026.txt",
};
const udyamBenefits = {
  sourceTitle: "Benefits of taking Udyam Registration (Office of Development Commissioner, MSME)",
  sourceUrl: "https://dcmsme.gov.in/Benefits%20of%20UR.pdf",
  readOn: "2026-12-31", textFile: "udyam-benefits-2022.txt",
};
const udyamPortal = {
  sourceTitle: "Important to Know (Udyam Registration Portal)",
  sourceUrl: "https://udyamregistration.gov.in/Important.aspx",
  readOn: "2026-12-31", textFile: "udyam-portal.txt",
};

export const facts = {
  shishuLimit: { ...mudra, page: "page 4", quote: "The Shishu category covers loans up to ₹50,000" },
  mudraWork: { ...mudra, page: "page 2", quote: "non-farm micro and small enterprises across manufacturing, trading, services, and allied agricultural activities" },
  udyamPan: { ...udyamPortal, page: 'section "Must Follow"', quote: "Having PAN and GSTIN (As per applicablity of CGST Act 2017 and as notified by the ministry of MSME vide S.O. 1055(E) dated 05th March 2021) is required for Udyam Registration" },
  udyamGst: { ...udyamBenefits, page: "page 3", quote: "The exemption from the requirement of having GSTIN shall be as per the provisions of the Central Goods and Services Tax Act, 2017" },
  udyamAadhaar: { ...udyamPortal, page: 'section "More on registration process"', quote: "Aadhaar number shall be required for Udyam Registration." },
} satisfies Record<string, Fact>;

/** The only papers the saved documents name. All three are for Udyam; no saved document lists papers for a Shishu loan. */
export const udyamPapers = [
  { code: "aadhaar", fact: facts.udyamAadhaar },
  { code: "pan", fact: facts.udyamPan },
  { code: "gstin", fact: facts.udyamGst },
] as const;

/** The exact words behind an answer. */
export const quoteFor = (answer: SchemeAnswer): string =>
  Object.values(facts).find((f) => f.sourceUrl === answer.sourceUrl && f.page === answer.page)!.quote;

const answer = (code: SchemeAnswer["code"], status: SchemeAnswer["status"], missing: string[], fact: Fact): SchemeAnswer => ({
  code, status, missing, sourceTitle: fact.sourceTitle, sourceUrl: fact.sourceUrl, page: fact.page, readOn: fact.readOn,
});

type Known = Parameters<CheckSchemes>[0];

function shishu({ loanPaise, field }: Known): SchemeAnswer {
  if (loanPaise !== null && loanPaise > SHISHU_LIMIT_PAISE) return answer("mudra_shishu", "no", [], facts.shishuLimit);
  const missing = [...(loanPaise ? [] : ["loanPaise"]), ...(field === null ? ["field"] : [])];
  // Farm work itself does not count, but allied work such as dairy does, and she is not asked which she does.
  if (field === "farming") return answer("mudra_shishu", "need_info", [...missing, "alliedWork"], facts.mudraWork);
  return answer("mudra_shishu", missing.length ? "need_info" : "likely", missing, facts.shishuLimit);
}

function udyam({ hasPan }: Known): SchemeAnswer {
  if (hasPan === false) return answer("udyam", "no", [], facts.udyamPan);
  if (hasPan === null) return answer("udyam", "need_info", ["hasPan"], facts.udyamPan);
  // GSTIN is needed only above a turnover limit that no saved document gives, so this is never "likely".
  return answer("udyam", "need_info", ["gstin"], facts.udyamGst);
}

export const checkSchemes: CheckSchemes = (known) => [shishu(known), udyam(known)];
