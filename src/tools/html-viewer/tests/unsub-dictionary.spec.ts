import { describe, expect, it } from "vitest";
import {
  anchorVisibleText,
  detectUnsubAnchors,
  guessUnsubLanguage,
  looksLikeUnsub,
  UNSUB_LANGUAGES,
} from "../engine/unsub-dictionary";

describe("Unsub dictionary data", () => {
  it("ships 20+ languages with unique codes, phrases and sentences", () => {
    expect(UNSUB_LANGUAGES.length).toBeGreaterThanOrEqual(20);
    const codes = UNSUB_LANGUAGES.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const language of UNSUB_LANGUAGES) {
      expect(language.linkTexts.length).toBeGreaterThan(0);
      expect(language.sentence).toContain("{link}");
    }
  });
  it("every phrase is unique across languages (relabel must be unambiguous)", () => {
    const all = UNSUB_LANGUAGES.flatMap((l) => l.linkTexts.map((p) => p.toLowerCase()));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("Unsub detection", () => {
  it("matches classic English patterns in href or text", () => {
    expect(looksLikeUnsub('<a href="https://x.com/unsubscribe?u=1">Go</a>')).toBe(true);
    expect(looksLikeUnsub('<a href="https://x.com/page">Unsubscribe</a>')).toBe(true);
    expect(looksLikeUnsub('<a href="https://x.com/opt-out">Go</a>')).toBe(true);
  });
  it("matches the dictionary languages", () => {
    expect(looksLikeUnsub('<a href="https://x.com/p">Afmelden</a>')).toBe(true); // nl
    expect(looksLikeUnsub('<a href="https://x.com/p">Se désabonner</a>')).toBe(true); // fr
    expect(looksLikeUnsub('<a href="https://x.com/p">Hier abmelden</a>')).toBe(true); // de
    expect(looksLikeUnsub('<a href="https://x.com/p">Darse de baja</a>')).toBe(true); // es
    expect(looksLikeUnsub('<a href="https://x.com/p">Disiscriviti</a>')).toBe(true); // it
    expect(looksLikeUnsub('<a href="https://x.com/p">Wypisz się</a>')).toBe(true); // pl
    expect(looksLikeUnsub('<a href="https://x.com/p">Отписаться от рассылки</a>')).toBe(true); // ru
    expect(looksLikeUnsub('<a href="https://x.com/p">Відписатися</a>')).toBe(true); // uk
    expect(looksLikeUnsub('<a href="https://x.com/p">Abonelikten çık</a>')).toBe(true); // tr
    expect(looksLikeUnsub('<a href="https://x.com/p">إلغاء الاشتراك</a>')).toBe(true); // ar
    expect(looksLikeUnsub('<a href="https://x.com/p">退订</a>')).toBe(true); // zh
    expect(looksLikeUnsub('<a href="https://x.com/p">配信停止</a>')).toBe(true); // ja
    expect(looksLikeUnsub('<a href="https://x.com/p">Afmeld dig her</a>')).toBe(true); // da
    expect(looksLikeUnsub('<a href="https://x.com/p">Meld deg av</a>')).toBe(true); // no
    expect(looksLikeUnsub('<a href="https://x.com/p">Peruuta tilaus</a>')).toBe(true); // fi
  });
  it("does not match ordinary marketing text", () => {
    expect(looksLikeUnsub('<a href="https://shop.com/sale">Shop now</a>')).toBe(false);
    expect(looksLikeUnsub('<a href="https://shop.com/weekend">Big discounts</a>')).toBe(false);
    expect(looksLikeUnsub('<a href="https://shop.com/estonia">Visit Tallinn</a>')).toBe(false);
    expect(looksLikeUnsub('<a href="https://shop.com/abandoned">Your cart</a>')).toBe(false);
  });
  it("detects anchors with text and href in document order", () => {
    const html =
      '<p><a href="https://a.com">Shop</a> <a href="https://b.com/unsb">Afmelden</a></p>';
    const found = detectUnsubAnchors(html);
    expect(found).toEqual([{ text: "Afmelden", href: "https://b.com/unsb" }]);
  });
  it("extracts visible text through nested tags and entities", () => {
    expect(anchorVisibleText('<a href="#">Afmeld&nbsp;hier</a>')).toBe("Afmeld hier");
    expect(anchorVisibleText('<a href="#"><b>Se</b> désabonner</a>')).toBe("Se désabonner");
  });
  it("guesses the language of existing unsub text", () => {
    expect(guessUnsubLanguage('<a href="#">Afmelden hier</a>')).toBe("nl");
    expect(guessUnsubLanguage('<a href="#">Se désabonner</a>')).toBe("fr");
    expect(guessUnsubLanguage('<a href="https://x.com/unsub">Click</a>')).toBeNull();
  });
});
