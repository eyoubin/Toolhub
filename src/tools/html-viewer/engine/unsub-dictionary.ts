/**
 * Multi-language unsubscribe dictionary for the Campaign panel.
 *
 * Multi-use design:
 *  1. DETECT — the hint matcher finds existing unsubscribe links in any
 *     listed language (href or visible anchor text), so link replacement
 *     doesn't depend on English-only words.
 *  2. RELABEL — rewrite a detected unsub link's text with a phrase from
 *     the chosen language ("Afmelden", "Se désabonner", …).
 *  3. INSERT — when the creative has no unsub link at all, append a
 *     compliance footer block: the language's sentence with {link} swapped
 *     for an anchor pointing at the campaign's unsub URL.
 */

export interface UnsubLanguage {
  code: string;
  name: string;
  /** Short phrases for the link text itself (variant chips in the UI). */
  linkTexts: string[];
  /** Full compliance sentence — {link} becomes the unsubscribe anchor. */
  sentence: string;
}

export const UNSUB_LANGUAGES: readonly UnsubLanguage[] = [
  {
    code: "en",
    name: "English",
    linkTexts: ["Unsubscribe", "Unsubscribe here", "Opt out", "Click here to unsubscribe"],
    sentence:
      "You are receiving this email because you subscribed to our newsletter. {link}",
  },
  {
    code: "nl",
    name: "Dutch · Nederlands",
    linkTexts: ["Afmelden", "Afmelden hier", "Uitschrijven", "Klik hier om u af te melden"],
    sentence:
      "U ontvangt deze e-mail omdat u zich heeft aangemeld voor onze nieuwsbrief. {link}",
  },
  {
    code: "de",
    name: "German · Deutsch",
    linkTexts: ["Abmelden", "Hier abmelden", "Newsletter abbestellen"],
    sentence:
      "Sie erhalten diese E-Mail, weil Sie unseren Newsletter abonniert haben. {link}",
  },
  {
    code: "fr",
    name: "French · Français",
    linkTexts: ["Se désabonner", "Me désabonner", "Désabonnement", "Cliquez ici pour vous désabonner"],
    sentence:
      "Vous recevez cet e-mail car vous vous êtes inscrit à notre newsletter. {link}",
  },
  {
    code: "es",
    name: "Spanish · Español",
    linkTexts: ["Darse de baja", "Cancelar suscripción", "Anular suscripción"],
    sentence:
      "Recibe este correo porque se ha suscrito a nuestro boletín. {link}",
  },
  {
    code: "it",
    name: "Italian · Italiano",
    linkTexts: ["Disiscriviti", "Cancellati", "Annulla iscrizione"],
    sentence:
      "Ricevi questa email perché ti sei iscritto alla nostra newsletter. {link}",
  },
  {
    code: "pt",
    name: "Portuguese · Português",
    linkTexts: ["Cancelar subscrição", "Cancelar inscrição", "Cancelar assinatura"],
    sentence:
      "Recebe este e-mail porque subscreveu a nossa newsletter. {link}",
  },
  {
    code: "sv",
    name: "Swedish · Svenska",
    linkTexts: ["Avregistrera", "Avprenumerera", "Avbeställ"],
    sentence:
      "Du får detta e-postmeddelande eftersom du prenumererar på vårt nyhetsbrev. {link}",
  },
  {
    code: "da",
    name: "Danish · Dansk",
    linkTexts: ["Afmeld", "Afmeld her", "Frameld"],
    sentence:
      "Du modtager denne e-mail, fordi du har tilmeldt dig vores nyhedsbrev. {link}",
  },
  {
    code: "no",
    name: "Norwegian · Norsk",
    linkTexts: ["Avmeld", "Meld deg av", "Avslutt abonnement"],
    sentence:
      "Du mottar denne e-posten fordi du har meldt deg på nyhetsbrevet vårt. {link}",
  },
  {
    code: "fi",
    name: "Finnish · Suomi",
    linkTexts: ["Peruuta tilaus", "Lopeta tilaus", "Poistu listalta"],
    sentence:
      "Saat tämän sähköpostin, koska olet tilannut uutiskirjeemme. {link}",
  },
  {
    code: "pl",
    name: "Polish · Polski",
    linkTexts: ["Wypisz się", "Wypisanie z listy", "Zrezygnuj z subskrypcji"],
    sentence:
      "Otrzymujesz tego e-maila, ponieważ zapisałeś się do naszego newslettera. {link}",
  },
  {
    code: "ro",
    name: "Romanian · Română",
    linkTexts: ["Dezabonare", "Dezabonează-te", "Renunță la abonament"],
    sentence:
      "Primiți acest e-mail deoarece v-ați abonat la newsletter-ul nostru. {link}",
  },
  {
    code: "tr",
    name: "Turkish · Türkçe",
    linkTexts: ["Abonelikten çık", "Listeden çık", "İptal et"],
    sentence:
      "Bültenimize abone olduğunuz için bu e-postayı alıyorsunuz. {link}",
  },
  {
    code: "ru",
    name: "Russian · Русский",
    linkTexts: ["Отписаться", "Отписаться от рассылки"],
    sentence:
      "Вы получаете это письмо, потому что подписались на нашу рассылку. {link}",
  },
  {
    code: "uk",
    name: "Ukrainian · Українська",
    linkTexts: ["Відписатися", "Скасувати підписку"],
    sentence:
      "Ви отримуєте цей лист, тому що підписалися на нашу розсилку. {link}",
  },
  {
    code: "el",
    name: "Greek · Ελληνικά",
    linkTexts: ["Απεγγραφή", "Διαγραφή από τη λίστα"],
    sentence:
      "Λαμβάνετε αυτό το email επειδή έχετε εγγραφεί στο newsletter μας. {link}",
  },
  {
    code: "hu",
    name: "Hungarian · Magyar",
    linkTexts: ["Leiratkozás", "Leiratkozom"],
    sentence:
      "Ezt az e-mailt azért kapja, mert feliratkozott hírlevelünkre. {link}",
  },
  {
    code: "cs",
    name: "Czech · Čeština",
    linkTexts: ["Odhlásit se", "Zrušit odběr"],
    sentence:
      "Tento e-mail dostáváte, protože jste se přihlásili k odběru našeho newsletteru. {link}",
  },
  {
    code: "ar",
    name: "Arabic · العربية",
    linkTexts: ["إلغاء الاشتراك", "إلغاء الاشتراك من القائمة"],
    sentence:
      "تتلقى هذا البريد الإلكتروني لأنك مشترك في نشرتنا البريدية. {link}",
  },
  {
    code: "zh",
    name: "Chinese · 中文",
    linkTexts: ["退订", "取消订阅"],
    sentence: "您收到此邮件是因为您订阅了我们的邮件列表。{link}",
  },
  {
    code: "ja",
    name: "Japanese · 日本語",
    linkTexts: ["配信停止", "登録解除"],
    sentence: "このメールは、当社のニュースレターをご購読いただいた方にお送りしています。{link}",
  },
];

/** Every short phrase in the dictionary, lowercased and longest first. */
const ALL_LINK_PHRASES: string[] = UNSUB_LANGUAGES.flatMap((l) => l.linkTexts)
  .map((p) => p.toLowerCase())
  .sort((a, b) => b.length - a.length);

/**
 * Detection hints for href or anchor text. Covers the dictionary
 * languages plus the classic EN patterns; accented and unaccented FR/ES/
 * PT forms are both listed so pasted sources without proper encoding
 * still match.
 */
const UNSUB_HINT_SOURCE = [
  "unsub", "unsb", "opt[\\s-]?out", "optout", "sign[\\s-]?off", "list-unsubscribe",
  "afmeld", "uitschrijv", "uitschreven",
  "abmeld", "abbestell",
  "désabon", "desabon",
  "darse de baja", "dar de baja", "anular suscripci[óo]n",
  "disiscriv", "annulla iscrizione", "cancellati",
  "cancelar subscri", "cancelar inscri", "cancelar assinatura", "desinscrever",
  "avregistrera", "avprenumerera", "avbest\u00e4ll",
  "framel[d]",
  "avmeld", "avslutt abonnement", "meld deg av",
  "peruuta tilaus", "lopeta tilaus", "poistu listalta",
  "wypisz si\u0119", "wypisanie", "rezygnacj",
  "dezabon", "renun\u021b\u0103",
  "abonelikten \u00e7\u0131k", "listeden \u00e7\u0131k",
  "\u043e\u0442\u043f\u0438\u0441", // отпис (ru: отписаться/отписка)
  "\u0432\u0456\u0434\u043f\u0438\u0441", // відпис (uk)
  "\u03b1\u03c0\u03b5\u03b3\u03b3\u03c1\u03b1\u03c6", // απεγγραφ (el)
  "leiratkoz",
  "odhl\u00e1sit", "odhl\u00e1\u0161en", "zru\u0161it odb\u011br",
  "\u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u0627\u0634\u062a\u0631\u0627\u0643", // إلغاء الاشتراك
  "\u9000\u8ba2|\u53d6\u6d88\u8ba2\u9605", // 退订|取消订阅
  "\u914d\u4fe1\u505c\u6b62|\u767b\u9332\u89e3\u9664", // 配信停止|登録解除
];

export const UNSUB_HINT = new RegExp(UNSUB_HINT_SOURCE.join("|"), "i");

/** True when an anchor (href or visible text) hints at unsubscribing. */
export function looksLikeUnsub(anchorHtml: string): boolean {
  return UNSUB_HINT.test(anchorHtml);
}

/** Visible text of an anchor — tags stripped, entities decoded. */
export function anchorVisibleText(anchorHtml: string): string {
  const openEnd = anchorHtml.indexOf(">");
  const inner =
    openEnd >= 0 ? anchorHtml.slice(openEnd + 1) : anchorHtml;
  return inner
    .replace(/<\/a\s*>$/i, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function anchorHref(anchorHtml: string): string {
  const match = anchorHtml.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

export interface UnsubAnchor {
  text: string;
  href: string;
}

/** All unsub-hinting anchors in the HTML, in document order. */
export function detectUnsubAnchors(html: string): UnsubAnchor[] {
  const found: UnsubAnchor[] = [];
  const anchorRe = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  for (const match of html.matchAll(anchorRe)) {
    const anchor = match[0];
    if (!looksLikeUnsub(anchor)) continue;
    found.push({ text: anchorVisibleText(anchor), href: anchorHref(anchor) });
  }
  return found;
}

/** Guess the dictionary language of the unsub text found in the HTML. */
export function guessUnsubLanguage(html: string): string | null {
  const anchors = detectUnsubAnchors(html);
  for (const anchor of anchors) {
    const text = anchor.text.toLowerCase();
    for (const phrase of ALL_LINK_PHRASES) {
      if (text.includes(phrase)) {
        const lang = UNSUB_LANGUAGES.find((l) =>
          l.linkTexts.some((p) => p.toLowerCase() === phrase),
        );
        if (lang) return lang.code;
      }
    }
    if (UNSUB_HINT.test(anchor.text)) return null;
  }
  return null;
}
