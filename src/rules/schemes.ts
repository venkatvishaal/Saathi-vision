// Government schemes she may fit. Facts and quotes are in src/rules/sources/sources.md.
// The rules themselves come in phase B2. Until then every answer is need_info, so nothing is promised.
import type { CheckSchemes } from "@/contracts";

const READ_ON = "2026-12-31";

export const checkSchemes: CheckSchemes = (facts) => [
  {
    code: "mudra_shishu", status: "need_info",
    missing: [...(facts.loanPaise === null ? ["loanPaise"] : []), ...(facts.field === null ? ["field"] : [])],
    sourceTitle: "11 Years of Pradhan Mantri MUDRA Yojana (Press Information Bureau)",
    sourceUrl: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/apr/doc202648842601.pdf",
    page: "page 4", readOn: READ_ON,
  },
  {
    code: "udyam", status: "need_info",
    missing: facts.hasPan === null ? ["hasPan"] : [],
    sourceTitle: "Important to Know (Udyam Registration Portal)",
    sourceUrl: "https://udyamregistration.gov.in/Important.aspx",
    page: 'section "Must Follow"', readOn: READ_ON,
  },
];
