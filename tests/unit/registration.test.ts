import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanPhone, looksLikeABot, parseRegistration } from "@/lib/site/registration";
import { helloBondEmail, welcomeEmail } from "@/copy/emails";

const form = (fields: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const value of [v].flat()) f.append(k, value);
  return f;
};
const ID = "f3000000-0000-4000-8000-000000000001";

describe("registration form", () => {
  it("accepts a complete form and tidies it", () => {
    const result = parseRegistration(
      form({ fullName: "  Thandi Mokoena ", phone: "082 123 4567", email: "Thandi@Example.com", popia: "on", standIds: [ID, ID, "not-an-id"] }),
    );
    assert.ok(result.ok);
    assert.equal(result.input.fullName, "Thandi Mokoena");
    assert.equal(result.input.phone, "+27821234567");
    assert.equal(result.input.email, "thandi@example.com");
    assert.deepEqual(result.input.standIds, [ID]);
    assert.equal(result.input.helloBond, false, "Hello Bond stays off unless ticked");
  });

  it("asks for the missing pieces", () => {
    const result = parseRegistration(form({ fullName: "", phone: "123", email: "nope" }));
    assert.ok(!result.ok);
    assert.deepEqual(result.errors, { fullName: true, phone: true, email: true, popia: true });
  });

  it("accepts international numbers that start with +", () => {
    assert.equal(cleanPhone("+44 20 7946 0000"), "+442079460000");
    assert.equal(cleanPhone("12345"), null);
  });

  it("spots bots that fill in the hidden field", () => {
    assert.equal(looksLikeABot(form({ company: "Spam Ltd" })), true);
    assert.equal(looksLikeABot(form({})), false);
  });
});

describe("emails", () => {
  it("the Hello Bond email carries only name, phone, email and development", () => {
    const { text } = helloBondEmail({ buyerName: "Thandi", phone: "+27821234567", email: "t@example.com", developmentName: "St Helena Views", agentName: "Johan Nolan" });
    assert.match(text, /Name: Thandi/);
    assert.match(text, /Phone: \+27 82 123 4567/);
    assert.match(text, /Development: St Helena Views/);
    assert.doesNotMatch(text, /Erf|R\d/);
  });

  it("the welcome email greets the buyer by first name and lists their stands in SA format", () => {
    const { subject, text } = welcomeEmail({
      firstName: "Thandi",
      developmentName: "St Helena Views",
      agentName: "Johan Nolan",
      agentPhone: "+27821234567",
      brokerage: "eXp Realty South Africa",
      interests: [{ erf: "10962", sizeM2: 338, price: 439000 }],
    });
    assert.equal(subject, "Thanks for your interest in St Helena Views");
    assert.match(text, /^Hi Thandi,/);
    assert.match(text, /Erf 10962, 338 m², R439 000/);
    assert.match(text, /082 123 4567/);
    assert.doesNotMatch(text, /porch/i);
  });
});
