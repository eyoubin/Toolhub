import type { RecordType } from "./validate";

type Dict = Record<string, unknown>;

const asDict = (value: unknown): Dict => (typeof value === "object" && value !== null ? (value as Dict) : {});

/** One human-readable line per answer, as shown in the result list. */
export function formatAnswer(type: RecordType, answer: unknown): string {
  const record = asDict(answer);
  switch (type) {
    case "MX":
      return `${String(record.priority)} ${String(record.exchange)}`;
    case "SOA":
      return `${String(record.nsname)} ${String(record.hostmaster)} serial=${String(record.serial)}`;
    case "CAA": {
      const { critical, ...rest } = record;
      const [tag, value] = Object.entries(rest).find(([, v]) => typeof v === "string") ?? ["", ""];
      return `${critical ? "critical " : ""}${tag} "${value}"`;
    }
    default:
      return typeof answer === "string" ? answer : JSON.stringify(answer);
  }
}
