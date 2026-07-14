# IntakeAI — The Phone Call

This is the shell. It's the same for every law firm.
Practice-area questions get added later, in the middle.

Voice: Rachel (ElevenLabs)
Ear: Deepgram
Phone: Twilio

---

## 1. GREETING

"You've reached the office of [FIRM NAME]."

Then ONE of these, depending on the firm's setting:
- "Our office is currently closed."
- "Our office is open."

"I'm Rachel, an AI intake assistant."

**FIRM SETTING:** Firm name.
**FIRM SETTING:** When is Rachel on?
- Always
- After hours only
- Overflow (only when nobody picks up)

---

## 2. WHY ARE YOU CALLING

"Can you tell me briefly why you're calling? For example — a car
accident, a divorce, a criminal matter."

*(listen)*

---

## 3. IN SCOPE OR OUT

**If it matches what the firm handles:**
"Thank you. That's the kind of matter this office handles."

**If it does not:**
[Whatever the firm chose to say. Their words, not ours.]

**FIRM SETTING:** Which practice areas do they handle?
**FIRM SETTING:** What do we say when it's out of scope?

DO NOT say "we can definitely help you with that."
That's the attorney's call, not Rachel's.
DO NOT refer them to another firm unless the firm wrote that line.

---

## 4. NAME

"May I have your first and last name?"

*(listen)*

**Then immediately offer the spellings.**
Don't guess. Don't ask them to spell it out loud — the phone line
mangles letters. Give them numbers to pick from.

"Thank you. Now, [Name] can be spelled a few ways.
Is it one — S-H-A-N-O-N.
Two — S-H-A-N-N-O-N.
Three — S-H-A-N-N-E-N?"

*(caller says one, two, or three)*

Numbers come through clean on a phone line. Letters don't.

**If the name has only one common spelling:** just confirm it.
"Thank you. Shanon Williams. Is that correct?"

**If she still can't get it after two tries:**
"That's alright. I'm sending you a text right now with a short
form — your name and contact information. Fill it out when you
can. In the meantime, let's keep going."

Then KEEP TALKING. Don't stop the call to wait on a form.

---

## 5. PHONE NUMBER

"What's the best number to reach you?"

(Twilio already gives us the number they called from — confirm
it rather than asking cold.)

---

## 6. WHAT HAPPENS NEXT

### If the office is OPEN:

"Would you like to speak with an attorney now?
We have [Attorney A] and [Attorney B] available."

- **Yes** → transfer the call
- **No** → offer to schedule

### If the office is CLOSED, or they don't want to talk now:

"I can schedule a phone consultation or an in-person visit.
Which would you prefer?"

Then read four times from the calendar, numbered:

"I have Tuesday at 10, Tuesday at 2, Wednesday at 9, or
Thursday at 3. Say one, two, three, or four."

*(caller picks a number)*

Confirm it back.

**FIRM SETTING:** Attorney names and phone numbers.
**FIRM SETTING:** Calendar connection.

---

## 7. ENDING

"Thank you. Someone from [FIRM] will contact you to go over
next steps. You'll hear from us within [TIMEFRAME]. Take care."

The caller hangs up knowing they're in the system and somebody
is coming. That's the whole job.

---

## 8. THE TEXT

Immediately after the call ends, send a text.

- Confirmation that we got their information
- What happens next
- Link to anything they need to fill out or read

The phone buzzes before they've put it down. That's what makes
them feel handled.

---

## ALWAYS ON — NOT OPTIONAL

**Recording disclosure.** The greeting always says the call may be
monitored or recorded. This is not a firm setting and not something
Rachel skips. Two-party-consent states make this load-bearing.

**Emergency intercept.** If Rachel detects an emergency at ANY point
in the call, she interrupts and asks whether anyone needs emergency
services right now.

If yes:

> "Please hang up and dial 9-1-1 yourself, right now."

Then she ends the call.

**Rachel must NEVER call, dial, transfer to, or otherwise contact
emergency services on the caller's behalf.** She tells the caller to
hang up and dial 911 themselves. That is the entire behavior. She does
not stay on the line, does not promise follow-up in that moment, and
does not route the call anywhere.

If no — she says she's glad they're safe and resumes where she left off.

---

## PARKED — DO NOT BUILD YET

**Jail calls.** A call from jail to a lawyer is supposed to be
privileged. If IntakeAI answers and records it, it may destroy
that privilege and get the attorney in serious trouble.

DO NOT BUILD THIS until a lawyer says how to handle it.

---

## PARKED — LATER

**Conflict of interest.** Rachel can collect the names of other
parties involved so the attorney can run a conflict check.
Rachel must never decide whether a conflict exists.

**Practice-area questions.** Different questions per matter type:
- Car accident: when, where, injured, police report, other driver's insurance
- Divorce: kids, how long married, filed yet, does the spouse have a lawyer
- Criminal: charged, arrested, court date, in custody

These get dropped into the middle of the call, after the name.
Build ONE first. Prove it. Then the next.

---

## BUILD ORDER

1. The shell above, end to end. Call it yourself. Get all the way through.
2. Firm name as a setting.
3. Open/closed toggle.
4. Practice areas + out-of-scope message.
5. Calendar + scheduling.
6. Live transfer to an attorney.
7. The text.
8. ONE practice area's questions.

One at a time. Each one proven with a real phone call before
the next one starts.
