# Unvibe Privacy Policy

**Last updated: 16 November 2026**

## What Unvibe processes

Unvibe is a desktop application that helps you understand code. When you select code and activate Unvibe, the following may be sent to our AI provider:

- The exact code snippet you selected
- The file name and line range
- Your chosen explanation depth
- The programming language detected
- Questions and Chat messages you type
- On Pro, parts of nearby files from the same project, so an explanation can follow what the code calls
- For Change Briefs and diff explanations, the git diff you chose

## What Unvibe does NOT do

- Unvibe never sends your entire repository, and sends project files only as described above
- Unvibe never reads your screen or records your keystrokes outside of intentional selections
- Unvibe never runs arbitrary code, executes commands, or modifies your files
- Unvibe does not build its own model-training dataset from your code

## On-device secret filtering

Code selections, follow-up questions, and Chat messages are scanned for API keys, tokens, private keys, passwords, and connection strings **before** any data leaves your Mac. Known credential formats and password-style assignments block the request, and nothing is sent. If an explanation request only contains a string that looks random, you are shown what was found, and nothing is sent unless you choose Send anyway. Chat and lesson questions have no Send anyway step: a message with any finding is not sent. The filter catches common keys and tokens, but no filter can promise to find every sensitive value.

## Account and sync

When you create an account, your learning history (reviews and concepts) is synced across your devices via Supabase. This data includes:

- Review timestamps and outcomes
- Concepts encountered and understood
- Progress metrics counted from them

You can see your saved explanations and progress in the app at any time. Settings › Learning › **Markdown copy of your Library** (off until you choose a folder) keeps one Markdown file per lesson, with its code, the explanation, your Test me result and your note, in a folder you choose. Unvibe sends nothing about it; if iCloud, OneDrive, Dropbox or a similar service syncs that folder, it uploads these files like any other. For a copy of your synced data, email **hello@unvibe.site**. To delete it, see Data deletion below.

## Without an account

Without an account, the app sends a random install ID, your computer's system (Mac or Windows) and the app version with each cloud explanation and with the usage check it makes when it starts, so the free explanations can be counted. Under a hashed form of that ID, the server stores:

- When the app first started, and the system and version it started on (stored once, never updated)
- How many explanations it has used
- When it first explained the setup sample, first explained your own code, and first explained code again on a later day of its first week

No code or prompts are stored with it. Signed in, explanations carry your sign-in token instead of the install ID.

## Setup progress

The app can also send one message per setup step, the first time it happens: setup finished, Accessibility asked for and allowed (Mac only), signed in, the explanation level question answered, and the question about opening Unvibe when you log in shown and answered yes. Each message carries the step name with the same random install ID, system and app version, never your sign-in token. The server keeps only the step and the time it arrived (for signing in, only the day), never your code, file names, email or IP address. A step that does not get through is sent again on a later launch.

From version 0.1.45 this is off unless you turn it on, and updating to 0.1.45 switches it off once even if it was on before. Version 0.1.44 sends it until you switch it off. To turn it on or off, open Settings › Privacy & Data and use **Send setup progress** (in version 0.1.44 the switch reads **Send anonymous setup progress**). That switch does not cover the install ID, dates and counts under Without an account, which come with requests the app makes anyway, nor one message the app sends once, with that switch on or off, when its main window has been on screen for three seconds (from version 0.1.52). That message carries the step name with the same random install ID, system and app version; the server keeps only the step and the time it arrived. It helps us tell an install a person opened apart from an automatic one.

If you type an answer to the optional first-run question "Where did you hear about Unvibe?" and press Continue, it is sent once to Unvibe with this install's random ID, even with setup progress off, and kept with the anonymous install record for 12 months after the install started, with any email address or phone number in it removed; leave it blank and nothing is sent.

## Feedback

When you send feedback from the app or the website, Unvibe stores your star rating and message, where it came from (the app version or the page), and your email only if you add it. Your IP address is used only in the server's memory, to stop repeated sends, and is not stored with your feedback. The server and the app send no analytics event for it; on the website, if you pressed Allow on the analytics bar, the site records one Mixpanel event with the star rating.

**Survey answers:** from version 0.1.47 the app may show a short optional survey once, with 4 questions about Unvibe. If you answer it and press Send, your answers, the app version and your random install ID go to Unvibe's server; nothing is sent before you press Send, and closing it sends nothing. Answers are checked on your computer first, and any that look like a key or password are not sent. The server stores the install ID only as a keyed hash. Answers are kept 12 months. The team reads them and may use AI tools that don't train on your data to summarise them. To delete them later, email **support@unvibe.site** with the install ID the app shows after you press Send.

## Third-party services

AI explanations and Chat replies are generated by Anthropic's Claude API. No code or text you write is sent without your explicit action (requesting an explanation, asking a question, or sending a Chat message). Anthropic's Commercial Terms decide how Anthropic handles that content. If you add your own provider key in the app (Gemini, Anthropic, OpenAI, Grok, DeepSeek or Kimi), requests go to that provider under its terms instead.

Authentication and data sync are powered by Supabase. Supabase provides the database and auth infrastructure.

Fonts: app versions up to and including 0.1.51 loaded their fonts from Google Fonts (fonts.googleapis.com and fonts.gstatic.com) when the explanation window or companion opened, which gave Google your IP address and your device's browser details, such as the operating system and app version. From version 0.1.52 the fonts are built into the app and no request goes to Google.

## Data deletion

Signed in, you can delete your account and all associated data at any time from Settings › Account & Plan › Delete account. If a paid subscription is still active, cancel it in Manage billing first. Deletion removes:

- All learning events and reviews
- Account credentials and session tokens
- Synced data on our servers
- On this computer: your learning, the API key you saved in Unvibe, and the name, email and last project folder saved in Unvibe

Without an account, **Erase learning** in Settings › Account & Plan removes every saved explanation from this computer.

Markdown files in a folder you chose for your Library are yours: turning that setting off, erasing or deleting your account leaves them where they are, and you delete them like any other file. Forgetting a lesson in the app while the setting is on removes that lesson's file.

## Contact

Questions about this policy: **hello@unvibe.site**
