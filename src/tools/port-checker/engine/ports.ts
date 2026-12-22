/** Port parsing, service names, safety guards and CSV for the Port Checker. */

export interface PortCombo {
  ip: string;
  port: number;
}

/** Well-known service names for common ports (display only). */
export const SERVICE_NAMES: Record<number, string> = {
  21: "FTP",
  22: "SSH",
  23: "Telnet",
  25: "SMTP",
  53: "DNS",
  80: "HTTP",
  110: "POP3",
  123: "NTP",
  143: "IMAP",
  389: "LDAP",
  443: "HTTPS",
  445: "SMB",
  465: "SMTPS",
  587: "SMTP submission",
  993: "IMAPS",
  995: "POP3S",
  1433: "MSSQL",
  1723: "PPTP",
  3306: "MySQL",
  3389: "RDP",
  5432: "PostgreSQL",
  5900: "VNC",
  6379: "Redis",
  8080: "HTTP alt",
  8443: "HTTPS alt",
  8181: "HTTP alt",
  1234: "Common service",
  27017: "MongoDB",
};

export function serviceName(port: number): string {
  return SERVICE_NAMES[port] ?? "";
}

/** IPv4 private / non-routable guard — the server never scans internal nets. */
export function isPublicIPv4(ip: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return false;
  const octets = m.slice(1).map(Number);
  if (octets.some((o) => o > 255)) return false;
  const [a, b] = octets as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return false; // this-network, private, loopback
  if (a === 169 && b === 254) return false; // link-local
  if (a === 172 && b >= 16 && b <= 31) return false; // private
  if (a === 192 && b === 168) return false; // private
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
  if (a >= 224) return false; // multicast + reserved
  return true;
}

/** Parse "22, 80, 443, 8000-8100" into a validated, deduped port list. */
export function parsePortSpec(spec: string, maxPorts: number): {
  ports: number[];
  invalid: string[];
  truncated: boolean;
} {
  const ports: number[] = [];
  const invalid: string[] = [];
  const seen = new Set<number>();
  let truncated = false;

  const tokens = spec.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);

  for (const token of tokens) {
    const range = /^(\d{1,5})\s*[-–]\s*(\d{1,5})$/.exec(token);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start < 1 || end > 65535 || start > end) {
        invalid.push(token);
        continue;
      }
      for (let port = start; port <= end; port++) {
        if (ports.length >= maxPorts) {
          truncated = true;
          return { ports, invalid, truncated };
        }
        if (!seen.has(port)) {
          seen.add(port);
          ports.push(port);
        }
      }
      continue;
    }
    if (!/^\d{1,5}$/.test(token)) {
      invalid.push(token);
      continue;
    }
    const port = Number(token);
    if (port < 1 || port > 65535) {
      invalid.push(token);
      continue;
    }
    if (ports.length >= maxPorts) {
      truncated = true;
      return { ports, invalid, truncated };
    }
    if (!seen.has(port)) {
      seen.add(port);
      ports.push(port);
    }
  }
  return { ports, invalid, truncated };
}

export interface PortScanRow {
  ip: string;
  port: number;
  status: "open" | "closed" | "timeout";
  service: string;
}

export function toPortCsv(rows: PortScanRow[]): string {
  const head = "ip,port,service,status";
  const body = rows
    .map((row) => `${row.ip},${row.port},${row.service || ""},${row.status}`)
    .join("\n");
  return `${head}\n${body}`;
}
