# Purple Sales Presentation (light)

The simple version of Purple Pitch: a list of clients, and each client's sales presentation to edit and present. Nothing else.

The full Sales Hub, with leads, the email sequence, notes and user administration, is kept untouched in `../purple-pitch`. Both apps use the same database and the same Google sign-in, so a client created in one appears in the other.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Google sign-in only works on port 3000, so stop the full app first if it is running.

## Use it

1. **New client**: name, company and email. Their presentation is created with them.
2. **Edit presentation**: change the prices, the name on the presentation, the optional sections and the sales rep. Changes save on their own and the preview shows what the client will see.
3. **Present**: opens the presentation full size. Down or space to move, 1 to 9 to jump to a section, F for fullscreen, Esc to leave.

`AGENTS.md` has the rules and the details for anyone changing the code.
