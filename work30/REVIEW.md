# One reviewer per language
Several helpers wrote language L. Make their work read as one person's. Read RULES.md first. Tools, run from /home/user/w:
- `python3 find.py L "English words" [max lines]` shows every English line with these words and its translation.
- `python3 kshared.py L` shows Kahoot questions and answers whose text comes from another part.
Do this, in order:
1. Read all `tr/out/L/doubts-*.txt`. Settle each mismatch they name between parts (role names such as Greeter and Recruiter or Role Bank, booth, Playbook part names, slide titles such as "Stop and Think", product life cycle stages, mission/vision, letters of names). Choose one wording, the one most lines already use if it is good.
2. Search these yourself and make each the same everywhere: "Playbook", "Role Bank", "booth", "club fair", "Stop and Think", "Borrowed Hoodie" (Priya took it WITHOUT asking, the title must not say otherwise), "Money Lab", "Scam Radar", "Case Study", "Review the explanation", "Correct.", "Not quite", "Proximity", "brand voice", "opportunity cost", "scarcity", "index fund", "dividend", "deep work", "buffer", "boundary", "assertive". Also five names of made-up people: Jordan, Priya, Maya, Sam, Zainab.
3. `kshared.py`: where the shared wording is wrong in the Kahoot (for example "Good" is an economics good, "More" is an amount, not a menu), write the right one to `tr/out/L/kahoot.tsv` as `row<TAB>translation`.
4. Read 25 quiz questions with their answers and feedback, spread over c11b, c16b, c22e, c31a and c33c, and 40 random lines of other parts, as a student would. Fix what is wrong, unclear or reads like a translation. If you see one mistake repeated, search for it everywhere.
Write every correction as a full new line, `number<TAB>translation`, to `tr/out/L/zfix.tsv` (same number of `¦` as the English; it overrides the parts). Change only what needs it, and never the other files. At the end run `python3 zcheck.py L`.
Report in at most 50 words: how many lines fixed, how good the language is overall (1 to 10) and which part is weakest.
