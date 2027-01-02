const HE_LOCATION_ID = "pXKYyW3cv1sJQXxpV0FP";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v, max = 500) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").trim().slice(0, max);

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function onRequestPost(context) {
  const { request, env } = context;
  let d = {};
  try {
    const ct = request.headers.get("content-type") || "";
    d = ct.includes("application/json") ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return json({ ok: false, error: "Invalid request payload." }, 400);
  }

  // Silent honeypot drop
  if (clean(d["bot-field"], 40) || clean(d._gotcha, 40)) {
    return json({ ok: true, ref: "HE-RECEIVED" }, 200);
  }

  const business_name = clean(d.business_name, 140);
  const owner_name = clean(d.owner_name, 120);
  const owner_email = clean(d.owner_email, 160).toLowerCase();
  const owner_phone = clean(d.owner_phone, 40);
  const website = clean(d.website, 200);
  const business_phone = clean(d.business_phone, 40);
  const package_tier = clean(d.package_tier, 60) || "standard_997";
  const service_area = clean(d.service_area, 200);
  const hours = clean(d.hours, 240);
  const services = clean(d.services, 1200);
  const faqs = clean(d.faqs, 1200);
  const brand_notes = clean(d.brand_notes, 600);

  if (!business_name || !owner_name || !EMAIL_RE.test(owner_email) || !owner_phone || !service_area || !hours || !services || !d.consent) {
    return json({ ok: false, error: "Please complete all required fields and check consent." }, 400);
  }

  const pit = env.HE_HIREAIVOICE_PIT || "";
  if (!pit) {
    return json({ ok: false, error: "Intake temporarily unavailable. Call or text (661) 400-1720." }, 503);
  }

  const [firstName, ...rest] = owner_name.split(/\s+/);
  const lastName = rest.join(" ");
  const heHeaders = {
    Authorization: "Bearer " + pit,
    Version: "2021-07-28",
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "Mozilla/5.0",
  };

  const upRes = await fetch("https://services.leadconnectorhq.com/contacts/upsert", {
    method: "POST",
    headers: heHeaders,
    body: JSON.stringify({
      locationId: HE_LOCATION_ID,
      firstName,
      lastName,
      email: owner_email,
      phone: owner_phone,
      companyName: business_name,
      website: website || undefined,
      source: "hireaivoice.com/start/",
      tags: ["client-onboarding-queue", "turnkey-launch-intake", "tier:" + package_tier],
    }),
  });
  if (!upRes.ok) {
    return json({ ok: false, error: "Could not save your launch intake. Please call or text (661) 400-1720." }, 502);
  }
  const upJson = await upRes.json().catch(() => ({}));
  const cid = (upJson.contact && upJson.contact.id) || upJson.id || "";

  const noteBody = [
    "TURNKEY CLIENT LAUNCH INTAKE (hireaivoice.com/start/)",
    `Business: ${business_name}`,
    `Owner: ${owner_name} | ${owner_phone} | ${owner_email}`,
    `Package Tier: ${package_tier}`,
    `Website: ${website || "(none)"}`,
    `Business / Forwarding Line: ${business_phone || "(none)"}`,
    `Service Area: ${service_area}`,
    `Hours & After-Hours Rules: ${hours}`,
    `Top 5 Services: ${services}`,
    `Top 5 Caller Questions: ${faqs || "(none)"}`,
    `Calendar / Brand Notes: ${brand_notes || "(none)"}`,
    "Consent: Yes (HonorElevate / HireAIVoice team may contact to launch setup)",
  ].join("\n");

  if (cid) {
    context.waitUntil(
      fetch(`https://services.leadconnectorhq.com/contacts/${cid}/notes`, {
        method: "POST",
        headers: heHeaders,
        body: JSON.stringify({ body: noteBody }),
      }).catch(() => {})
    );
  }

  const ref = "LAUNCH-" + Date.now().toString(36).toUpperCase();
  return json({ ok: true, ref }, 200);
}
