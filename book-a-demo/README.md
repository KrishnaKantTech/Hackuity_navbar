# Book a Demo: fresh form after Back

Page: https://www.hackuity.ai/book-a-demo (Webflow site `hackuityai`, page `6a883dede3f444269cb2d1a1`)

## Ticket

After a visitor submits the form and presses Back, they should see the form again,
empty. Today they see the page as they left it, with the "thank you" message.

## Cause

- The HubSpot form shows its thank-you message in place of the form (inline message,
  no redirect URL). The form lives in an iframe HubSpot builds on load.
- RevenueHero then opens the scheduler. After a booking it closes the scheduler and
  sends the visitor to its redirect URL (it also redirects disqualified leads).
- On Back, the browser restores the page from its back/forward cache: same DOM, same
  thank-you message, and any pending RevenueHero timer resumes.
- Reproduced on the live page in Chrome: `pageshow.persisted === true`, the old
  thank-you state came back unchanged.

## Fix

`back-button-fix.html`: on `pageshow` with `persisted`, hide the form box and any
RevenueHero scheduler (`#rh-dialog`), then reload. A normal load or a reload does
nothing, so it cannot loop.

## Where it goes

Append `back-button-fix.html` to the end of the form's Code Embed on the Book a
Demo page (the embed inside `.book-a-demo-right-content` that holds the HubSpot and
RevenueHero scripts). It must sit inside that embed: it hides its own parent box.

`form-embed.html` is the whole embed (the live code, copied verbatim on 2026-12-17,
plus the fix), ready to paste over the current one.

Status: pasted into the Designer on 2026-12-17 (Code Embed `d879172b-5515-c7f2-46e7-c37097268835`)
through the Webflow MCP and read back. Not published.

## Tested (Chrome, 2026-12-17, no real form submission)

- Live page with the fix injected: simulated thank-you state, left the page, pressed
  Back. Restore detected, box hidden, page reloaded, form back and visible, thank-you
  gone.
- Local copy with the snippet exactly as shipped: reloads once, no loop, typed value
  gone.
- Not tested: Safari / iOS Safari, Firefox (both fire `pageshow` with `persisted`).

## Empty fields (no pre-fill)

After the reload the form still showed the visitor's first name, last name and
email. That was HubSpot, not the Back button: for a returning contact (known by the
`hubspotutk` cookie) the form definition comes back with their known values and the
form fills them in.

Fix: `ignoreCurrentValues: true` in `hbspt.forms.create`. It is one of the options
HubSpot's v2 embed accepts; when set, the embed drops the known values before it
builds the form. Hidden fields keep their form defaults (lead source stays
"Demand Capture"), and the tracking cookie is still sent with the submission, so
attribution is unchanged.

Tested on the live page in a browser that HubSpot knows (2026-12-17): the same form
without the option was pre-filled, with the option first name, last name and email
were empty. Lead source was "Demand Capture" in both.

Status: in the Designer on 2026-12-17, not published.
