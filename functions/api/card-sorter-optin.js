// Cloudflare Pages Function: /api/card-sorter-optin
// Captures verified human opt-ins for the free Small Business Card-to-QuickBooks Sorter
// into HonorElevate HireAIVoice sub-account (pXKYyW3cv1sJQXxpV0FP) with honeypot protection.

const HE_LOCATION_ID = "pXKYyW3cv1sJQXxpV0FP";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function onRequestPost(context) {
  const { request, env } = context;
  let data = {};
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      data = await request.json();
    } else {
      const fd = await request.formData();
      data = Object.fromEntries(fd.entries());
    }
  } catch {
    return json({ ok: false, error: "Invalid request payload." }, 400);
  }

  // Honeypot bot trap
  if (String(data["bot-field"] || data.company_url || "").trim() !== "") {
    return json({ ok: true, downloadUrl: "/card-sorter/Card-to-QuickBooks-Sorter.html" }, 200);
  }

  const firstName = String(data.firstName || "").trim().slice(0, 80);
  const email = String(data.email || "").trim().toLowerCase().slice(0, 120);
  const business = String(data.business || "").trim().slice(0, 120);

  if (!firstName || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Please enter a valid first name and email address." }, 400);
  }

  let crmSaved = false;
  const pit = env.HE_HIREAIVOICE_PIT || "";
  if (pit) {
    try {
      const resp = await fetch("https://services.leadconnectorhq.com/contacts/upsert", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${pit}`,
          "Version": "2021-07-28",
          "Content-Type": "application/json",
          "Accept": "application/json",
          "User-Agent": "HireAIVoice-CardSorter/1.0"
        },
        body: JSON.stringify({
          locationId: HE_LOCATION_ID,
          firstName,
          email,
          companyName: business || undefined,
          source: "hireaivoice.com/card-sorter",
          tags: ["card-sorter-optin", "lane-b-lead-magnet"]
        })
      });
      crmSaved = resp.ok;
    } catch {
      crmSaved = false;
    }
  }

  return json({
    ok: true,
    crmSaved,
    downloadUrl: "/card-sorter/Card-to-QuickBooks-Sorter.html"
  }, 200);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
