# How to Unlock the Founder's Vault

The Vault is already built and on the website. These steps flip the switch
so YOUR account can see it. Nobody else will ever see it.

---

## Step 1 — Set the secret key on Railway

1. Go to railway.app and sign in
2. Click your BrantVale project
3. Click the **Variables** tab
4. Click **New Variable**
5. Name it exactly:  `ADMIN_SECRET_KEY`
6. Set the value to any password you want to invent
   (example: brantvale2026founder — but make up your own, something you will remember)
7. Click Save / Deploy
8. Wait about 1 minute for the site to restart

---

## Step 2 — Visit this URL in your browser

Open any browser and go to this address.
Replace the two parts in ALL CAPS with your real info:

```
https://brantvale.com/api/users/make-admin?email=YOUR_EMAIL_HERE&admin_key=YOUR_SECRET_KEY_HERE
```

Example of what it looks like filled in:
```
https://brantvale.com/api/users/make-admin?email=shanon@example.com&admin_key=brantvale2026founder
```

If it worked, the page will show:
  {"message": "... is now an admin", "is_admin": true}

---

## Step 3 — Log in and find the Vault

1. Go to brantvale.com
2. Log in with your account
3. Look at the left sidebar — you will see a gold section at the bottom that says **Founder** with a **Founder's Vault** link
4. Click it

That's it. You only have to do this once. After that it is permanent.

---

## Notes
- Nobody else can do this. The secret key is only in YOUR Railway account.
- If the URL says "Invalid admin key" — double check that the key in the URL
  exactly matches what you typed in Railway. No extra spaces.
- If the URL says "User not found" — the email in the URL doesn't match the
  email you used to sign up on brantvale.com.
- You do NOT need to do this again after it works once.
