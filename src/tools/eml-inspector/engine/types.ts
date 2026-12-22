export interface EmailAddress {
  name: string;
  email: string;
}

export interface ReceivedHop {
  index: number;
  from: string;
  by: string;
  with: string;
  date: string;
  raw: string;
}

export interface AuthenticationResult {
  method: "spf" | "dkim" | "dmarc";
  result: string;
  reason: string;
  domain: string;
  raw: string;
}

export interface AuthenticationInstance {
  source: "Authentication-Results" | "ARC-Authentication-Results";
  header: string;
  results: AuthenticationResult[];
}

export interface MimePart {
  contentType: string;
  filename: string;
  size: number;
  disposition: string;
  textContent?: string;
  htmlSource?: string;
  children?: MimePart[];
}

export interface AttachmentInfo {
  filename: string;
  contentType: string;
  size: number;
}

export interface ParsedEmail {
  headers: Record<string, string[]>;
  from: EmailAddress[];
  to: EmailAddress[];
  cc: EmailAddress[];
  subject: string;
  date: string;
  messageId: string;
  authenticationResults: AuthenticationResult[];
  text: string;
  html: string;
  summary: {
    subject: string;
    from: EmailAddress[];
    to: EmailAddress[];
    date: string;
    messageId: string;
  };
  received: ReceivedHop[];
  authentication: AuthenticationInstance[];
  body: {
    text: string;
    html: string;
  };
  attachments: AttachmentInfo[];
  mimeTree: MimePart | null;
  errors: string[];
}