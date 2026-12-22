import type { ToolSlug } from "@/lib/registry";
import type { ToolGuide } from "../guide-types";

export const networkDnsGuides = {
  "ip-range-lookup": {
    primaryIntent:
      "attribute every subnet in a batch of IPv4 blocks to its announcing ASN, holder, country, and network website before outreach, audits, or firewall work",
    introduction:
      "IP Range Lookup turns a list of IPv4 addresses, CIDR blocks, or dash-separated ranges into a subnet table: it splits your input at the chunk size you choose, deduplicates overlapping blocks, and resolves the announcing ASN, holding organization, country, and network website for each chunk. Network engineers and abuse investigators use it to attribute ranges before outreach or firewall work. Pressing Lookup sends your prefixes through ToolHub's server to RIPEstat, with discovered ASNs also passed to PeeringDB for website data; splitting, dedupe, and filtering happen in your browser.",
    benefits: [
      {
        title: "Subnet-level attribution",
        body: "Split any address list at /16 through /32 and learn which ASN, holding organization, and country announces each individual chunk â€” one row per subnet instead of one manual query at a time.",
      },
      {
        title: "Honest scale handling",
        body: "The breakdown always shows selected versus theoretical chunk counts and calls out exactly how many chunks the 256-chunk safety cap omitted, so large blocks never truncate silently.",
      },
      {
        title: "A result set you can work with",
        body: "Filter rows by prefix, holder, ASN, or country, read the aggregated ASN summary with per-network counts, and export exactly the filtered view to CSV.",
      },
      {
        title: "Interruptible lookups",
        body: "Prefixes resolve in batches of 16 behind a live progress bar, and pressing Stop keeps every row already resolved while a toast reports how far the run got.",
      },
    ],
    steps: [
      {
        title: "Enter your targets",
        body: "Paste IPv4 addresses, CIDRs, or ranges into the input box, one per line or separated by commas. Valid and invalid counters update as you type, with the reason for each rejected token.",
      },
      {
        title: "Pick a chunk size",
        body: "Choose a prefix between /16 and /32 in the Chunk size selector. The default /24 splits a /16 into 256 chunks; /32 resolves individual addresses.",
      },
      {
        title: "Cap the run",
        body: "Set Max chunks between 1 and 256 to control how many subnets one lookup may resolve. The default matches the 256-chunk public safety cap.",
      },
      {
        title: "Review the breakdown",
        body: "Before running, the breakdown line reports how many input blocks expand into how many selected chunks of the theoretical total, including the count omitted by your cap.",
      },
      {
        title: "Run and monitor",
        body: "Press Lookup to resolve chunks in batches of 16. The progress bar tracks completed subnets, and Stop ends the run while keeping all rows fetched so far.",
      },
      {
        title: "Filter and export",
        body: "Narrow results by prefix, holder, ASN, or country using the filter controls, then click Export CSV to download the visible rows with attribution data intact.",
      },
    ],
    example: {
      input: "Chunk size /32, Max chunks 256, input:\n10.0.0.0/24",
      output:
        "Subnet breakdown: 1 input block â†’ 256 of 256 /32 chunks selected (nothing omitted). The detail table lists 10.0.0.0/32 through 10.0.0.255/32, each row carrying the announcing ASN, holder, country, and network website where known, and Export CSV writes all 256 rows.",
      explanation:
        "A /24 contains exactly 2^(32-24) = 256 single addresses, so chunking at /32 fills the safety cap precisely and the omitted count stays at zero.",
    },
    useCases: [
      {
        title: "Abuse-desk triage",
        body: "Paste the suspicious CIDRs from a report and see which networks announce them, with holder and country data that points the notification at the right operator.",
        audience: "abuse and trust & safety teams",
      },
      {
        title: "Hosting due diligence",
        body: "Check who announces and holds the ranges a prospective provider will assign before signing, and export the evidence for the decision file.",
        audience: "procurement and infrastructure buyers",
      },
      {
        title: "Range inventory audits",
        body: "Chunk a large allocation down to /24 and export a CSV recording the announcing ASN for every subnet in the block.",
        audience: "network engineers",
      },
    ],
    limitations: [
      "IPv4 only â€” IPv6 addresses and CIDRs are not accepted by the parser.",
      "A single run resolves at most 256 chunks; anything beyond that is reported as omitted rather than fetched.",
      "Attribution is only as current as RIPEstat's data, and unannounced space returns without an ASN or holder.",
      "Public prefix results can sit in the server's memory cache for up to 6 hours and network website results for 24 hours, so brand-new announcements may lag.",
    ],
    faqs: [
      {
        question: "Where does the ASN and holder information come from?",
        answer:
          "Prefix lookups travel through the ToolHub server to RIPEstat, a free and authoritative BGP data source. Once an ASN is discovered, it can also be sent to PeeringDB to attach the network's website to the row.",
      },
      {
        question: "What happens when my block produces more than 256 chunks?",
        answer:
          "The run caps at 256 chunks for safety. The breakdown line reports how many chunks were selected and how many were omitted by the limit, so nothing disappears silently â€” narrow the range, chunk coarser, or run the remainder separately.",
      },
      {
        question: "Why does a chunk show no ASN or holder?",
        answer:
          "If RIPEstat sees no BGP announcement for the prefix, the row is labeled Unannounced and the bgp.tools link falls back to the covering parent prefix. Reserved or freshly allocated space often has no announcement yet.",
      },
      {
        question: "Are the prefixes I paste kept anywhere?",
        answer:
          "They pass through ToolHub's server to RIPEstat and, for discovered ASNs, to PeeringDB. Public prefix results can remain in the server's memory cache for up to 6 hours and network website results for 24 hours; neither cache is durable storage.",
      },
      {
        question: "Can I stop a lookup halfway through a large range?",
        answer:
          "Yes. While the progress bar is moving, press Stop; the current batch of 16 prefixes finishes, every already-resolved row stays in the table, and a toast tells you exactly how many subnets were completed.",
      },
    ],
  },

  "port-checker": {
    primaryIntent:
      "verify which TCP ports on public IPv4 hosts actually accept connections, keeping filtered results honestly separate from closed ones",
    introduction:
      "Port Checker runs bounded TCP connect checks against public IPv4 addresses, CIDRs, or ranges and reports every port as open, closed, or filtered. System administrators use it to verify firewall rules from an outside vantage point, and mail operators use it to confirm which service ports actually answer. The IP targets, port list, and timeout you set are sent to ToolHub's server, which performs the real socket connections; private and internal addresses are refused, and scan results are not stored.",
    benefits: [
      {
        title: "Real connect checks",
        body: "Every result comes from an actual TCP connection opened by ToolHub's server, not a heuristic, with the standard service name displayed next to each port number.",
      },
      {
        title: "Fast coverage of big lists",
        body: "Expand CIDRs and ranges into as many as 512 addresses, combine them with up to 200 ports, and watch 250-pair batches complete on a progress bar you can halt at any moment.",
      },
      {
        title: "Filtered versus closed, distinguished",
        body: "Results separate closed ports from 'no answer' timeouts, so a firewalled or downed host is never misreported as having no listening services.",
      },
      {
        title: "Presets and CSV export",
        body: "One-click port sets for web, mail, infrastructure, databases, and remote access speed up routine checks, and the current result view exports to CSV with a single click.",
      },
    ],
    steps: [
      {
        title: "Enter public IPv4 targets",
        body: "Paste addresses, CIDRs, or ranges into the left input box, one per line. Expansion is capped at 512 IPs, and invalid tokens are listed with reasons below the box.",
      },
      {
        title: "Specify ports",
        body: "Type individual ports or ranges such as 8000-8100 into the Ports field, or click a preset chip for common web, mail, infrastructure, database, or remote-access sets. Up to 200 ports are accepted.",
      },
      {
        title: "Set the timeout",
        body: "Enter a timeout between 500 and 15,000 milliseconds. Longer timeouts give slow or distant hosts a chance to answer; shorter ones finish big scans faster.",
      },
      {
        title: "Check the pair count",
        body: "The control row shows the exact number of ip:port pairs the run will attempt before you start, so accidental /16 expansions are caught early.",
      },
      {
        title: "Scan and monitor",
        body: "Press Scan to begin. Batches of 250 pairs report back continuously on the progress bar, and Stop halts the run while keeping results collected so far.",
      },
      {
        title: "Read and export results",
        body: "Toggle 'Show open ports only' to focus on listening services, note the open/closed/timeout summary in the header, and export the table to CSV.",
      },
    ],
    useCases: [
      {
        title: "Firewall rule verification",
        body: "After a change window, confirm from outside the network that only the intended ports answer and everything else is closed or filtered.",
        audience: "system administrators",
      },
      {
        title: "Mail-path debugging",
        body: "Use the Mail preset covering 25, 110, 143, 465, 587, 993, and 995 to see which SMTP and IMAP ports respond, keeping filtered results distinct from closed ones.",
        audience: "mail server operators",
      },
      {
        title: "Service migration checks",
        body: "Scan the old and new hosts over the same port set before cutover and export both CSVs to document what moved and when.",
        audience: "DevOps engineers",
      },
    ],
    limitations: [
      "Public IPv4 only â€” private and internal targets are refused by design.",
      "TCP connect checks only: no UDP probing, no banner grabbing, and no version detection.",
      "A 'no answer' result is inconclusive â€” the port may be filtered by a firewall or the host may be down, never proof that it is closed.",
      "Runs are bounded by the manifest limits: at most 5,000 address-port combinations per request and a 500â€“15,000 ms timeout window.",
      "Scan only addresses you have permission to test.",
    ],
    faqs: [
      {
        question: "Why does a working mail server show 'no answer' instead of closed?",
        answer:
          "'No answer' means the probe was dropped â€” a firewall filtered it or the host was unreachable â€” which is an inconclusive outcome, not evidence the port is closed. Mail infrastructure is frequently filtered, and some providers block outbound port 25 entirely.",
      },
      {
        question: "Can I scan internal addresses like 10.0.0.1 or 192.168.1.1?",
        answer:
          "No. The scanner refuses private and internal targets and checks public IPv4 addresses only, because a scan originating from ToolHub's server cannot legitimately probe networks it is not part of.",
      },
      {
        question: "How large can one scan be?",
        answer:
          "Up to 512 expanded IP addresses against as many as 200 ports, within the 5,000 address-port combinations allowed per request. The header counts the exact number of pairs before you press Scan, and results arrive in batches of 250.",
      },
      {
        question: "What is the difference between 'closed' and 'no answer'?",
        answer:
          "'Closed' means the host itself answered and nothing listens on that port. 'No answer' means the connection attempt timed out inside your 500â€“15,000 ms window, leaving the port filtered or the host unreachable â€” two situations the tool deliberately does not conflate.",
      },
      {
        question: "Does ToolHub store the results of my scan?",
        answer:
          "No. Targets and results are processed for the request only and are not cached. The IPs, port numbers, and timeout you enter are sent to ToolHub's server, which performs the bounded TCP connections on your behalf.",
      },
    ],
  },

  "subnet-calculator": {
    primaryIntent:
      "turn one IPv4 CIDR into its exact network, broadcast, mask, and host boundaries, then split it into ready-to-assign child subnets",
    introduction:
      "Subnet Calculator does instant IPv4 arithmetic: enter an address with a prefix and it returns the network and broadcast addresses, netmask, wildcard mask, first and last usable hosts, usable-host and total-address counts, address class, and whether the block is public or private. It then splits the block into smaller subnets on request. Students working through subnetting exercises and administrators carving up address space both get exact numbers, and every calculation happens in your browser â€” no input is transmitted or stored.",
    benefits: [
      {
        title: "Every number for one block",
        body: "Network, broadcast, netmask, wildcard, first and last host, usable-host count, total addresses, class, and public/private flag all appear the moment you type a valid CIDR.",
      },
      {
        title: "Instant subnet splitting",
        body: "Choose any prefix longer than the input block and receive each child subnet's network address, host range, and broadcast in a scrollable table, ready to assign.",
      },
      {
        title: "Zero-friction privacy",
        body: "All math executes in the browser; the addresses you analyze are never sent to ToolHub or anyone else, and neither inputs nor results are retained.",
      },
      {
        title: "Copy-ready output",
        body: "A single copy button captures the whole summary as plain label-and-value lines that drop straight into tickets and network documentation.",
      },
    ],
    steps: [
      {
        title: "Enter an address and prefix",
        body: "Type an IPv4 address with an optional prefix from 0 to 32, such as 192.168.1.10/24. Invalid input raises an inline error describing the expected format.",
      },
      {
        title: "Use the example chips",
        body: "Click any example chip â€” 192.168.1.10/24, 10.0.0.0/8, 172.16.5.4/20, or 203.0.113.7/31 â€” to load a ready-made input and see the output format.",
      },
      {
        title: "Read the summary cards",
        body: "The card grid lists network, broadcast, netmask, wildcard, first and last host, usable hosts, total addresses, class, and whether the block is private or public.",
      },
      {
        title: "Copy the summary",
        body: "Press the copy button next to the CIDR heading to place every summary line on the clipboard as plain text.",
      },
      {
        title: "Split the block",
        body: "Pick a prefix longer than the input in the 'Split into subnets of' selector. Each resulting subnet appears with its network, first host, last host, and broadcast.",
      },
      {
        title: "Review the split table",
        body: "Scroll the split table to inspect child subnets; when a split produces 256 or more of them, the view shows the first 256 and says so.",
      },
    ],
    example: {
      input: "10.0.0.0/24",
      output:
        "Network 10.0.0.0 Â· Broadcast 10.0.0.255 Â· Netmask 255.255.255.0 Â· Wildcard 0.0.0.255 Â· First host 10.0.0.1 Â· Last host 10.0.0.254 Â· Usable hosts 254 Â· Total addresses 256 Â· Class A Â· Private / reserved",
      explanation:
        "A /24 leaves 8 host bits, giving 2^8 = 256 total addresses; subtracting the network and broadcast addresses leaves 254 usable hosts, and 10.0.0.0 falls in the private 10.0.0.0/8 range.",
    },
    useCases: [
      {
        title: "Planning an address plan",
        body: "Split a /20 into /24s with host ranges and broadcast addresses before allocating VLANs or sites.",
        audience: "network engineers",
      },
      {
        title: "Subnetting coursework",
        body: "Check hand-calculated network, broadcast, and usable-host answers against the tool's exact output while studying for networking exams.",
        audience: "students and certification candidates",
      },
      {
        title: "Documentation and tickets",
        body: "Copy the label-and-value summary straight into a change ticket so reviewers see the exact masks and ranges being deployed.",
        audience: "IT operations teams",
      },
    ],
    limitations: [
      "IPv4 only â€” the calculator does not accept IPv6 input.",
      "It performs arithmetic only and makes no live queries, so it cannot tell you who a public range is allocated to.",
      "The split table lists at most the first 256 child subnets of a split.",
      "One block at a time â€” there is no batch input for multiple CIDRs.",
    ],
    faqs: [
      {
        question: "Does the calculator support IPv6?",
        answer:
          "No â€” the math is IPv4 only. Enter an IPv4 address with an optional prefix length from 0 to 32; IPv6 input is reported as invalid with a message stating what the tool expects.",
      },
      {
        question: "Is any of my input uploaded?",
        answer:
          "Nothing leaves the browser. Subnet calculation and splitting are pure on-device math, and ToolHub retains neither the addresses you enter nor the results you generate.",
      },
      {
        question: "How does the split feature work?",
        answer:
          "Pick a prefix longer than the input block and the tool lists every resulting subnet with its network address, first and last host, and broadcast. When a split produces 256 or more subnets, the table shows the first 256 and notes the truncation.",
      },
      {
        question: "What is the wildcard mask for?",
        answer:
          "Wildcard masks are the inverse of the netmask and appear in router ACL syntax, most familiarly Cisco access lists. A /24 netmask of 255.255.255.0 corresponds to the wildcard 0.0.0.255.",
      },
      {
        question: "Can it tell me who owns a public range?",
        answer:
          "No. The calculator does arithmetic only and performs no live queries. For allocation and BGP attribution, run the same blocks through IP Range Lookup, which resolves ASN, holder, and country data per subnet.",
      },
    ],
  },

  "dns-lookup": {
    primaryIntent:
      "inspect the live A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA records a domain publishes, one hostname at a time",
    introduction:
      "DNS Lookup queries a hostname for any of eight record types â€” A, AAAA, MX, NS, TXT, CNAME, SOA, or CAA â€” and lists every answer together with the resolver round-trip time. Developers confirming a deploy, mail administrators validating MX and SPF records, and security teams reading CAA policies all use it as a quick dig replacement. The hostname and record type are sent to ToolHub's server, which asks its own configured DNS resolver; the query and its answers are processed for the request only.",
    benefits: [
      {
        title: "The eight types that matter",
        body: "A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA cover the records behind websites, mail routing, name servers, and certificate-issuance policy in one selector.",
      },
      {
        title: "An outside resolver view",
        body: "Answers come from the ToolHub server's resolver rather than your machine's cache, so you see the records the wider world actually resolves right now.",
      },
      {
        title: "Clear empty states",
        body: "The tool distinguishes an existing name with no records of the selected type from an NXDOMAIN name that does not exist at all, which matters during incident triage.",
      },
      {
        title: "Copy answers verbatim",
        body: "Every formatted answer line can be copied as a set for tickets, runbooks, or DNS change logs, with the round-trip time shown alongside.",
      },
    ],
    steps: [
      {
        title: "Enter the hostname",
        body: "Type the domain or subdomain you want to inspect in the Hostname field, for example example.com or mail.example.org.",
      },
      {
        title: "Choose the record type",
        body: "Select A, AAAA, MX, NS, TXT, CNAME, SOA, or CAA from the Record type dropdown, depending on what you are verifying.",
      },
      {
        title: "Run the lookup",
        body: "Press Lookup. The hostname and type go to ToolHub's server, which queries its configured DNS resolver and returns the answer set.",
      },
      {
        title: "Read the answers",
        body: "Each answer prints on its own line with the record type, queried name, and resolver round-trip time in milliseconds in the header.",
      },
      {
        title: "Copy the result",
        body: "When answers are present, use the copy button to place all formatted lines on the clipboard for your runbook or ticket.",
      },
    ],
    useCases: [
      {
        title: "Pre-launch record checks",
        body: "Verify A, AAAA, and CNAME values before a cutover, then confirm MX and SPF TXT records immediately after DNS changes go live.",
        audience: "developers",
      },
      {
        title: "Mail deliverability setup",
        body: "Confirm that MX hosts, SPF TXT strings, and CAA policies publish exactly as intended before sending production mail.",
        audience: "mail administrators",
      },
      {
        title: "Incident diagnosis",
        body: "During outages, separate an NXDOMAIN answer from an existing name with missing record types to distinguish registrar or DNS-hosting failures from record misconfigurations.",
        audience: "on-call engineers",
      },
    ],
    limitations: [
      "One hostname per request â€” there is no batch mode.",
      "Eight record types only: A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA; PTR and other types are not offered here.",
      "Answers reflect the ToolHub server's resolver view, with no TTL display and no visibility into locally cached answers.",
      "It is not a propagation checker â€” GeoDNS and other resolver-dependent answers can differ from what your own network sees.",
    ],
    faqs: [
      {
        question: "Which DNS record types can I query?",
        answer:
          "Eight types: A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA. Each request resolves one hostname with one selected type, and every returned value is printed on its own line.",
      },
      {
        question: "Why don't TTLs or my local resolver's cached answers appear?",
        answer:
          "Answers come from the ToolHub server's resolver, not from your machine, so the display shows the records plus the server round-trip time in milliseconds â€” no TTL column and no entries from any local cache.",
      },
      {
        question: "What is the difference between 'no records' and NXDOMAIN?",
        answer:
          "NXDOMAIN means the hostname itself does not exist in DNS. 'No records of this type' means the name exists but carries no answers for the selected type â€” a domain with an A record but no MX, for instance.",
      },
      {
        question: "Is the hostname I query shared with third parties?",
        answer:
          "No external providers are involved. The hostname and record type go to the ToolHub server, which queries its configured DNS resolver, and both are processed for the request only without any caching.",
      },
      {
        question: "Can I look up hundreds of domains at once?",
        answer:
          "Not here â€” the tool resolves exactly one hostname per request by design. For batch PTR and reverse-IP work across a list of addresses, use the rDNS Checker instead.",
      },
    ],
  },

  "rdns-checker": {
    primaryIntent:
      "batch-resolve PTR records for a list of IP addresses and surface the domains associated with each one, past and present, with per-provider transparency",
    introduction:
      "rDNS Checker resolves PTR records for a batch of IPv4 and IPv6 addresses and, for a limited subset, layers on reverse-IP and passive-DNS intelligence about which domains are associated with each address. Deliverability teams screening sending IPs and analysts mapping hosting footprints are the typical users. Addresses go to ToolHub's server for PTR resolution; the first ten unique addresses are also passed to providers such as Shodan InternetDB, HackerTarget, and AlienVault OTX, and discovered domains are re-verified against live DNS. The tool is in beta.",
    benefits: [
      {
        title: "PTR at batch scale",
        body: "Paste up to 512 addresses â€” single IPs, CIDRs, ranges, or IPv6 â€” and receive every PTR record with a per-row DNS status instead of running one lookup at a time.",
      },
      {
        title: "Associations beyond PTR",
        body: "Reverse-IP and passive-DNS providers surface domains that share an address even when no PTR exists, covering hosted-domain discovery that plain reverse DNS cannot do.",
      },
      {
        title: "Verification, not vibes",
        body: "Discovered domains are re-resolved against live DNS and labeled CURRENT, HISTORICAL, or UNVERIFIED, so stale associations are visible rather than silently mixed in.",
      },
      {
        title: "Provider transparency",
        body: "The Provider Status tab reports each source's state, timing, and result count, including optional providers that are waiting on API keys or were skipped.",
      },
    ],
    steps: [
      {
        title: "Paste your addresses",
        body: "Enter IPv4 or IPv6 addresses, CIDRs, or ranges one per line. Invalid tokens are listed with reasons, and IPv6 CIDR expansion is rejected because it is enormous.",
      },
      {
        title: "Set the batch ceiling",
        body: "Adjust Max IPs (default 256, hard limit 512 per request) to control how many addresses one run may expand.",
      },
      {
        title: "Run the batch PTR lookup",
        body: "Press Check rDNS. Addresses resolve in batches of 64 with a live progress bar, and Stop keeps every row completed so far.",
      },
      {
        title: "Read the Overview",
        body: "The Overview tab totals target IPs, PTR records found, discovered domains, current associations, historical entries, and healthy sources at a glance.",
      },
      {
        title: "Drill into the tabs",
        body: "PTR Records shows per-IP hostnames; Associated Domains and Historical DNS list discovered domains with status and sources; Provider Status reports each provider's outcome, including needs-key states.",
      },
      {
        title: "Export the result",
        body: "Download the domain list as CSV with statuses and sources, as plain TXT, or as full JSON containing both PTR rows and intelligence reports.",
      },
    ],
    useCases: [
      {
        title: "Sending-IP screening",
        body: "Batch-check a provider's IP pool for PTR records and associated domains before dedicating it to email sending.",
        audience: "deliverability specialists",
      },
      {
        title: "Hosting footprint mapping",
        body: "Discover which domains share an address via reverse-IP sources, then filter the list to CURRENT associations only.",
        audience: "security analysts",
      },
      {
        title: "PTR hygiene audits",
        body: "Export a CSV of PTR records across a CIDR and flag rows with no PTR for follow-up with the operator.",
        audience: "network administrators",
      },
    ],
    limitations: [
      "Beta: reverse-IP and passive-DNS coverage varies by provider, quota, and deployment configuration, so enrichment depth is not guaranteed between runs.",
      "Provider-backed enrichment is limited to the first 10 unique addresses per run; all addresses still get PTR resolution.",
      "Optional providers (SecurityTrails, ViewDNS, Farsight DNSDB) stay inactive until their API keys are configured, and the Provider Status tab shows it.",
      "IPv6 CIDR ranges are rejected â€” single IPv6 addresses work, but expanding a v6 prefix is not supported.",
      "Missing PTR records and empty provider responses are genuine outcomes of the data, not error states.",
    ],
    faqs: [
      {
        question: "Why is this tool marked beta?",
        answer:
          "Reverse-IP and passive-DNS coverage differs by provider, quota, and deployment configuration, so enrichment depth is not guaranteed between runs. PTR resolution itself is stable, and the Provider Status tab reports exactly what each source returned.",
      },
      {
        question: "Why is only a subset of my IPs enriched with domains?",
        answer:
          "Every address gets a PTR lookup, but provider-backed enrichment is limited to the first 10 unique addresses per run to respect free-provider quotas. Put the addresses you care most about at the top of the input.",
      },
      {
        question: "What do the CURRENT, HISTORICAL, and UNVERIFIED labels mean?",
        answer:
          "Candidate domains from providers are re-resolved against live DNS before display. CURRENT means the domain still resolves to the IP today; HISTORICAL and UNVERIFIED mean passive sources saw the pairing but it no longer verifies.",
      },
      {
        question: "Which intelligence providers are used?",
        answer:
          "Shodan InternetDB, HackerTarget, and AlienVault OTX run without configuration. SecurityTrails, ViewDNS, and Farsight DNSDB activate only when their API keys are present, and the Provider Status tab flags any source marked needs-key or skipped.",
      },
      {
        question: "An IP shows 'no PTR' â€” is that a problem?",
        answer:
          "Not necessarily. Many legitimate addresses simply have no reverse record configured, so 'no PTR' is a factual outcome rather than an error or a clean bill of health. Judge it against your use case â€” mail senders, for example, usually need a matching PTR.",
      },
    ],
  },


  "ipv6-subnet-calculator": {
    primaryIntent:
      "canonicalize IPv6 addresses, expose exact network and host boundaries with BigInt precision, and carve a prefix into child subnets without silent truncation",
    introduction:
      "IPv6 Subnet Calculator turns one address-plus-prefix into the full picture: the RFC 5952 compressed form, the expanded eight-group form, the masked network address, the first and last addresses in the block, and the exact address totals computed with BigInt arithmetic, so even a /0 or a /64 never loses a digit. It also splits any prefix into equal child subnets and states plainly how many were listed versus omitted by the display cap. Every calculation runs locally in your browser; addresses, prefixes, and results are never transmitted to ToolHub or any other provider and nothing is retained.",
    benefits: [
      {
        title: "BigInt-exact counts",
        body: "Address totals for any prefix are computed as exact 128-bit integers and printed with digit grouping, so a /64 correctly reports 18,446,744,073,709,551,616 total addresses without floating-point rounding.",
      },
      {
        title: "Both spellings of every address",
        body: "Each result shows the RFC 5952-style compressed form next to the fully expanded eight-group form, and compression always collapses the leftmost longest zero run of two groups or more.",
      },
      {
        title: "Tolerant parsing, precise errors",
        body: "Full and ::-compressed forms, upper or lower case, and an embedded dotted-quad tail such as ::ffff:192.0.2.1 all parse, while malformed input gets a specific message naming the offending group or limit.",
      },
      {
        title: "Honest splitting at any depth",
        body: "Child subnets list up to 256 rows with their exact first and last addresses, and whenever a split yields more, the header reports the selected count, the theoretical total, and the number omitted.",
      },
    ],
    steps: [
      {
        title: "Type an address and prefix",
        body: "Enter an IPv6 address with an optional prefix from /0 to /128, such as 2001:db8::1/64. A bare address is treated as a single /128 host, and a live inline error explains any malformed input.",
      },
      {
        title: "Load an example chip",
        body: "Click one of the preset chips — 2001:db8::/32, 2001:db8::1/64, 2001:db8::dead:beef/48, 2001:db8::/127, or ::ffff:192.0.2.1 — to fill the input and see the output format immediately.",
      },
      {
        title: "Read the result cards",
        body: "The card grid shows the prefix, masked network, first and last addresses in the range, the compressed and expanded spellings, the exact total address count, and the host-address count under its stated convention.",
      },
      {
        title: "Copy the summary lines",
        body: "Press Copy summary to place every label-and-value line on the clipboard as plain text that drops straight into tickets, runbooks, or address-plan documents.",
      },
      {
        title: "Split into child subnets",
        body: "Choose a target prefix up to 32 bits longer than the input in the Split selector. Each child block is listed with its subnet CIDR and exact first and last addresses, computed with BigInt boundaries.",
      },
      {
        title: "Watch the cap, not silence",
        body: "When a split produces more than 256 subnets, the table shows the first 256 and the header line reports the theoretical total and the omitted count, so truncation is always explicit.",
      },
    ],
    example: {
      input: "2001:db8::/32, split into subnets of /34",
      output:
        "Four subnets, nothing omitted: 2001:db8::/34 (first 2001:db8::, last 2001:db8:3fff:ffff:ffff:ffff:ffff:ffff), 2001:db8:4000::/34 (last 2001:db8:7fff:ffff:ffff:ffff:ffff:ffff), 2001:db8:8000::/34 (last 2001:db8:bfff:ffff:ffff:ffff:ffff:ffff), and 2001:db8:c000::/34 (last 2001:db8:ffff:ffff:ffff:ffff:ffff:ffff). Each /34 reports 19,807,040,628,566,084,398,385,987,584 total addresses and 19,807,040,628,566,084,398,385,987,582 host addresses.",
      explanation:
        "A /32 split at /34 yields 2^(34-32) = 4 equal children spaced 2^94 addresses apart, verified against this tool's own engine output; each child contains 2^94 addresses, and the two reserved conventions subtract 2 only for host counting.",
    },
    useCases: [
      {
        title: "Allocating site prefixes",
        body: "Carve a provider-delegated block into equal customer or site prefixes with exact range boundaries, ready to delegate without off-by-one errors at 128-bit scale.",
        audience: "network engineers",
      },
      {
        title: "Documenting dual-stack plans",
        body: "Copy compressed and expanded spellings plus exact range cards into design documents so every reviewer quotes addresses in the same canonical form.",
        audience: "IT operations teams",
      },
      {
        title: "Checking IPv6 homework",
        body: "Verify hand-calculated network, range, and count answers for compression and subnetting exercises, including the /127 and /128 special cases.",
        audience: "students and certification candidates",
      },
    ],
    limitations: [
      "Arithmetic only — no DNS, WHOIS, or BGP attribution; use DNS Lookup or IP Range Lookup for live data.",
      "The split table lists at most 256 of a split's child subnets and one split may span at most 32 prefix bits; larger totals are reported as theoretical BigInt values with the omitted count.",
      "Dotted-quad tails such as ::ffff:192.0.2.1 are accepted and shown as standard IPv6 in expanded and compressed form; the tool never emits the embedded-dotted spelling.",
      "No gateway row is offered because IPv6 has no universal gateway convention; deployments commonly use ::1 or a link-local address instead.",
    ],
    faqs: [
      {
        question: "Is my address sent anywhere?",
        answer:
          "No. Parsing, canonicalization, range math, and splitting are pure BigInt computations executed locally in your browser, and ToolHub retains neither the addresses you enter nor any of the computed results.",
      },
      {
        question: "How are host counts for huge prefixes reported?",
        answer:
          "For prefixes up to /126 the host count is 2^(128-n) minus 2; a /127 holds 2 addresses as a point-to-point pair, a /128 holds 1, and every total is printed as an exact grouped BigInt rather than a rounded float.",
      },
      {
        question: "What happens when a split yields more than 256 subnets?",
        answer:
          "The table lists the first 256 rows and the header reports the selected count against the theoretical total, including exactly how many were omitted by the display cap, so nothing disappears silently.",
      },
      {
        question: "Which input forms does the parser accept?",
        answer:
          "Full eight-group form, ::-compressed form with at most one double colon, any letter case, and an embedded dotted-quad tail such as ::ffff:192.0.2.1. Zone indices like %eth0 and bare IPv4 text are rejected with messages naming the problem.",
      },
      {
        question: "Why is there no default gateway field?",
        answer:
          "IPv6 defines no universal gateway convention: routers are commonly reached at ::1 within the prefix or at a link-local address, so the tool shows no gateway row rather than presenting a convention as a standard.",
      },
    ],
  },

  "caa-record-builder": {
    primaryIntent:
      "assemble RFC 8659 CAA policy lines from a domain and validated issue, issuewild, and iodef fields before editing a DNS zone",
    introduction:
      "CAA Record Builder turns a domain name and a short list of policy fields into RFC 8659 CAA records, a review table, and a BIND-style zone snippet you can paste into your DNS provider. Records are generated locally in your browser: no DNS zone is queried, no record is published, and nothing is sent to a certificate authority. Because CA identifiers and optional parameters change over time, verify them against your CA's current documentation before using the output.",
    benefits: [
      {
        title: "Local policy synthesis",
        body: "Draft issuance and reporting policy without touching a live zone; the engine only formats and validates the literal values you enter.",
      },
      {
        title: "BIND-ready output",
        body: "Each accepted record becomes a full owner-name line with IN CAA, flags, tag, and quoted value, plus an optional zone comment header.",
      },
      {
        title: "Wildcard-aware drafting",
        body: "Add issuewild only when wildcard policy must differ; otherwise the notes explain the RFC 8659 fallback to your issue rules.",
      },
      {
        title: "Parameter checks before paste",
        body: "Issue values are checked for a valid CA domain and key=value parameters, while iodef accepts only mailto: or https:// destinations.",
      },
    ],
    steps: [
      {
        title: "Set the record owner",
        body: "Enter the domain that will own the CAA record set. The builder trims, lowercases, and removes a trailing dot before placing it at the start of each zone line.",
      },
      {
        title: "Add issuance policies",
        body: "Create an issue record with flags 0 or 128 and the CA domain identifier from your provider's documentation, then add issuewild only if wildcard certificates need separate rules.",
      },
      {
        title: "Add a reporting endpoint",
        body: "Optionally add an iodef record with a mailto: address or https:// URL where CAs should send incident reports; this does not authorize any CA by itself.",
      },
      {
        title: "Review diagnostics",
        body: "Read errors, warnings, notes, and removed duplicates before copying. Invalid records are omitted, and an empty issue value is flagged as a no-CA policy.",
      },
      {
        title: "Copy the zone lines",
        body: "Copy the generated BIND lines or the whole zone block, including the optional comment header, into your DNS host's record editor or zone file.",
      },
    ],
    example: {
      input:
        'Domain "example.com" with one issue record: flags 0, value "letsencrypt.org"',
      output: 'example.com. IN CAA 0 issue "letsencrypt.org"',
      explanation:
        'The default build also prefixes a comment line reading "; CAA records for example.com" in the zone view, and notes that wildcard issuance falls back to this issue policy because no issuewild record was added.',
    },
    useCases: [
      {
        title: "Pre-issuance lockdown",
        body: "Generate the exact CAA line for your chosen CA before a certificate order so the CA is authorized and unexpected issuers are excluded.",
        audience: "web and platform engineers",
      },
      {
        title: "Wildcard policy exceptions",
        body: "Draft a separate issuewild record when wildcard certificates must come from a different CA than ordinary names in the same zone.",
        audience: "security engineers",
      },
      {
        title: "Abuse-report routing",
        body: "Publish an iodef mailto or HTTPS endpoint alongside issuance policy so certificate authorities know where to send violation reports.",
        audience: "domain administrators",
      },
    ],
    limitations: [
      "The builder performs no DNS queries and cannot show which CAA records a domain currently publishes or whether a change has propagated.",
      "CA domain identifiers, accounturi values, and validationmethods parameters can change; presets are editorial starting points, not live-verified documentation.",
      "Without an issuewild record, wildcard issuance falls back to the issue policy, so a permissive issue rule also permits wildcard requests.",
      "An iodef record only advertises a reporting destination; it does not restrict issuance, and delivery of reports depends on each CA's implementation.",
      "Custom or non-standard tags may be ignored by CAs, and marking one critical can block issuance at CAs that do not implement it.",
    ],
    faqs: [
      {
        question: "Does this tool publish the CAA records it generates?",
        answer:
          "No. It only builds text in your browser. You must copy the lines into your DNS provider or zone file, and the tool never checks whether they were saved or propagated.",
      },
      {
        question: "Where should I find the right CA identifier for an issue record?",
        answer:
          "Use the CAA documentation of the certificate authority that will issue your certificate. Identifiers such as letsencrypt.org are literal domain names, not URLs, and provider requirements can change between certificate products.",
      },
      {
        question: "What happens to wildcard certificates when I only create an issue record?",
        answer:
          "RFC 8659 makes the issue policy the fallback for wildcard requests when no issuewild record exists. Add issuewild only when wildcard issuance should follow a different CA or be denied separately.",
      },
      {
        question: "Can an iodef record block certificate issuance?",
        answer:
          "No. It tells participating CAs where to send reports about policy violations or invalid issuance attempts. Enforcement comes from issue and issuewild records, and report delivery varies by CA.",
      },
      {
        question: "Why does the output mark some flag values with a warning?",
        answer:
          "RFC 8659 defines 0 for no flags and 128 for the critical bit. Other integers from 1 to 255 are reserved, so the builder keeps the record but warns that the value is unusual.",
      },
    ],
  },
} as const satisfies Partial<Record<ToolSlug, ToolGuide>>;





