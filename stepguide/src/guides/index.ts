// Guide registry. To add a new website guide later, create a new file that
// exports a `Guide`, import it here, and add it to `guides`. Nothing else in
// the extension needs to change — the side panel and step engine are generic.

import type { Guide } from "../types";
import { sampleGuide } from "./sample-guide";
import { linkedinProfileGuide } from "./linkedin-profile-guide";
import { gmailSendEmailGuide } from "./gmail-send-email-guide";

export const guides: Guide[] = [linkedinProfileGuide, gmailSendEmailGuide, sampleGuide];

export function getGuide(id: string): Guide | undefined {
  return guides.find((g) => g.id === id);
}

/** Does the given URL look supported by this guide? "*" means any page. */
export function guideSupportsUrl(guide: Guide, url: string): boolean {
  if (guide.supportedDomains.includes("*")) return true;
  return guide.supportedDomains.some((d) => url.includes(d));
}
