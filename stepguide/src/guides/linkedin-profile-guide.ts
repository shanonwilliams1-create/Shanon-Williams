import type { Guide } from "../types";

// "Build Your LinkedIn Profile"
//
// IMPORTANT: LinkedIn changes its markup frequently. Every target below lists
// several strategies (aria-label, role, visible text, nearby heading, selector)
// so the finder can survive small changes. The aria-labels / selectors here are
// best-effort guesses; when they miss, the step still shows a plain-language
// fallbackInstruction plus Try again / Skip buttons — it never breaks the guide.
//
// The extension only highlights and observes. The user performs every action
// (typing, clicking Save, adding a skill) themselves.
export const linkedinProfileGuide: Guide = {
  id: "linkedin-profile",
  title: "Build Your LinkedIn Profile",
  description: "A gentle, step-by-step walk through improving your own LinkedIn profile.",
  supportedDomains: ["linkedin.com"],
  steps: [
    {
      id: "open-profile",
      title: "Open your profile",
      instruction: "First, open your own profile page. Click your photo at the top, then click 'View Profile'.",
      spokenInstruction: "Open your own profile page. Click your photo at the top, then click View Profile.",
      pageMatch: ["linkedin.com"],
      target: {
        ariaLabels: ["Me", "View profile"],
        visibleTexts: ["View Profile", "Me"],
        selectors: ["a[href*='/in/']", "[data-control-name='identity_profile_photo']"],
        nearbyTexts: ["Me"],
      },
      expectedAction: "page_change",
      completionCheck: { type: "url_contains", value: "/in/" },
      fallbackInstruction:
        "At the very top of LinkedIn, find your small round photo. Click it. A menu opens. Click 'View Profile'.",
    },
    {
      id: "find-intro",
      title: "Find your intro box",
      instruction: "Good. This top box with your name and photo is your intro. Look at it, then press Next.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        selectors: ["section.pv-top-card", ".pv-top-card", "main section:first-of-type"],
        nearbyTexts: ["Add profile section", "Open to"],
      },
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "The intro is the first big box at the top of your profile, with your name in it.",
    },
    {
      id: "click-edit-intro",
      title: "Click the pencil",
      instruction: "Now click the small pencil (edit) button in your intro box.",
      spokenInstruction: "Click the small pencil, or edit button, in your intro box.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Edit intro", "Edit introduction"],
        visibleTexts: ["Edit intro"],
        selectors: ["button[aria-label*='Edit intro' i]", "a[aria-label*='Edit intro' i]"],
        nearbyTexts: ["Edit intro"],
      },
      expectedAction: "click",
      completionCheck: { type: "element_appears", value: "Edit intro" },
      fallbackInstruction: "Look near the top-right of your intro box for a small pencil icon. Click it.",
    },
    {
      id: "find-headline",
      title: "Find the headline box",
      instruction: "A window opened. Find the box called 'Headline'. The blue box points to it.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Headline"],
        selectors: ["input[id*='headline' i]", "textarea[id*='headline' i]", "input[name*='headline' i]"],
        nearbyTexts: ["Headline"],
      },
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "In the window, look for the label 'Headline'. The typing box is just below or beside it.",
    },
    {
      id: "explain-headline",
      title: "What a headline is",
      instruction:
        "Your headline is one short line about you. Example: 'Friendly plumber in Leeds'. Press Next when ready.",
      spokenInstruction:
        "Your headline is one short line about you. For example: Friendly plumber in Leeds. Press Next when you are ready.",
      pageMatch: ["linkedin.com/in/"],
      target: {},
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "A headline is a short line that says who you are or what you do.",
    },
    {
      id: "type-headline",
      title: "Type your headline",
      instruction: "Now type your headline in the box yourself. Take your time. Press Next when you are done.",
      spokenInstruction: "Now type your headline in the box yourself. Take your time.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Headline"],
        selectors: ["input[id*='headline' i]", "textarea[id*='headline' i]", "input[name*='headline' i]"],
        nearbyTexts: ["Headline"],
      },
      expectedAction: "type",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Click inside the Headline box and type one short line about yourself.",
    },
    {
      id: "save-headline",
      title: "Click Save",
      instruction: "Click the blue 'Save' button to keep your headline.",
      spokenInstruction: "Click the blue Save button to keep your headline.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Save"],
        visibleTexts: ["Save"],
        roles: ["button"],
        selectors: ["button[aria-label*='Save' i]"],
      },
      expectedAction: "click",
      completionCheck: { type: "element_disappears", value: "Edit intro" },
      fallbackInstruction: "Look at the bottom of the window for a blue 'Save' button. Click it.",
    },
    {
      id: "return-to-profile",
      title: "Back on your profile",
      instruction: "The window closed. You are back on your profile. Press Next to continue.",
      pageMatch: ["linkedin.com/in/"],
      target: {},
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "If the window is still open, click Save or the X to close it, then press Next.",
    },
    {
      id: "find-about",
      title: "Find the About box",
      instruction: "Scroll down a little to find the 'About' section. The blue box points to its title.",
      spokenInstruction: "Scroll down a little to find the About section.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        visibleTexts: ["About"],
        roles: ["heading"],
        selectors: ["#about", "section:has(#about)", "div[id='about']"],
        nearbyTexts: ["About"],
      },
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Scroll down until you see a box titled 'About'. It holds a paragraph about you.",
    },
    {
      id: "click-edit-about",
      title: "Edit About",
      instruction: "Click the pencil (edit) button next to the 'About' title.",
      spokenInstruction: "Click the pencil, or edit button, next to the About title.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Edit about", "Edit summary"],
        selectors: ["button[aria-label*='Edit about' i]", "a[aria-label*='Edit about' i]"],
        nearbyTexts: ["About"],
      },
      expectedAction: "click",
      completionCheck: { type: "element_appears", value: "Edit about" },
      fallbackInstruction: "Look to the right of the 'About' title for a small pencil icon. Click it.",
    },
    {
      id: "type-about",
      title: "Write your About text",
      instruction:
        "Type a few sentences about yourself in the big box. Say what you do and how to reach you. Press Next when done.",
      spokenInstruction:
        "Type a few sentences about yourself in the big box. Say what you do and how to reach you.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Text editor for About", "About"],
        selectors: ["textarea[id*='about' i]", "div[role='textbox']", "textarea"],
        nearbyTexts: ["About"],
      },
      expectedAction: "type",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Click inside the big writing box and type a few sentences about yourself.",
    },
    {
      id: "save-about",
      title: "Save your About",
      instruction: "Click the blue 'Save' button to keep your About text.",
      spokenInstruction: "Click the blue Save button to keep your About text.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Save"],
        visibleTexts: ["Save"],
        roles: ["button"],
        selectors: ["button[aria-label*='Save' i]"],
      },
      expectedAction: "click",
      completionCheck: { type: "element_disappears", value: "Edit about" },
      fallbackInstruction: "At the bottom of the window, click the blue 'Save' button.",
    },
    {
      id: "find-skills",
      title: "Find the Skills box",
      instruction: "Scroll down to find the 'Skills' section. The blue box points to its title.",
      spokenInstruction: "Scroll down to find the Skills section.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        visibleTexts: ["Skills"],
        roles: ["heading"],
        selectors: ["#skills", "div[id='skills']"],
        nearbyTexts: ["Skills"],
      },
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Keep scrolling down until you see a box titled 'Skills'.",
    },
    {
      id: "add-skill",
      title: "Add one skill",
      instruction:
        "Click 'Add skill'. A window opens. Type one skill yourself, choose it, then Save. Press Next when done.",
      spokenInstruction:
        "Click Add skill. A window opens. Type one skill yourself, choose it, then Save.",
      pageMatch: ["linkedin.com/in/"],
      target: {
        ariaLabels: ["Add skill", "Add new skill"],
        visibleTexts: ["Add skill"],
        selectors: ["button[aria-label*='Add skill' i]", "a[aria-label*='skill' i]"],
        nearbyTexts: ["Skills"],
      },
      expectedAction: "click",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Near the 'Skills' title, look for a button that says 'Add skill'. Click it, then add one skill.",
    },
    {
      id: "complete",
      title: "You did it!",
      instruction: "Well done. Your profile is stronger now. You finished the guide. Press Next to complete it.",
      spokenInstruction: "Well done. Your profile is stronger now. You finished the guide.",
      pageMatch: ["linkedin.com/in/"],
      target: {},
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Press Next to finish the guide.",
    },
  ],
};
