# Fault Finder

A circuit is dead. Put a meter on it, read the voltages and name the part that failed.

Fault Finder is a browser game for learning to find faults in electronic circuits, and a tool for teachers who want to see how their students look for one. It runs on AWS Amplify.

**Live:** https://faultfinder.amplify.app

![Probing a board: the meter reads 1.902 V at point B, and one lamp is dark](docs/images/practice.png)

*A student probes a dead board. Below, a teacher replays what a student measured, and sees what each reading ruled out. The class shown is the made-up example in the app.*

![The teacher's page: class results, one student's probes on the circuit, and a list of readings](docs/images/replay.png)

## Who it is for

Electronics courses teach how circuits work. They seldom teach what to do when one stops working, because that needs a lab, a pile of broken boards and a teacher who can stand behind each student. Fault Finder needs a phone.

- **Students** probe a simulated board with a multimeter (DC and AC volts, resistance, diode test, continuity) and an oscilloscope, then name the broken part. Eight short lessons go from the first reading to faults that look alike, then 40 practice boards on 17 circuits earn stars and ranks. A lab lets them break any part and watch the voltages move. No account is needed.
- **Teachers** plant a fault, share a link or QR code, and replay every probe each student made. They see which readings narrowed the fault down and which told the student nothing.

## What is different about it

**It measures the search, not only the answer.** For every circuit the app knows what each possible fault would read at every pair of points. After each reading it can say how many suspects are left, which reading would split them best, and how many readings a careful search needs.

**The answer is not in the student's browser.** When a teacher plants a fault, their browser works out every reading the broken board can give and stores them in the database. A student's probe is a call to a Postgres function that returns one number and records the step. Students have no access to any table, and nothing sent to them names the fault.

**It accepts every answer that fits.** Some faults cannot be told apart with a meter. The app finds those and counts each of them as right.

## How it is built

| Part | Where |
|---|---|
| Circuit solver: modified nodal analysis, Newton iteration for diodes and transistors, backward Euler for capacitors | `engine/` |
| Every reading for every fault, worked out ahead of time | `engine/table.ts`, `src/tables.json` |
| The circuits, and the practice boards made from them | `src/circuits.ts`, `src/boards.ts` |
| Suspects, best next probe, length of a careful search | `src/analysis.ts` |
| Workbench, teacher pages and replay, in TypeScript with no framework | `src/` |
| Tables, row level security and the four functions students can call | `migrations/` |
| Sign-in, database and hosting settings | `amplify.jsonc` |

Three tables hold the class data: `boards`, `attempts` and `steps`. Teachers sign in with Amplify's email sign-in, and row level security limits them to their own boards and the attempts on them. To try the student side without a teacher, open the board with the code `TRYBOARD`. Signed-out students can call only `open_board`, `start_attempt`, `take_reading` and `submit_answer`.

If the backend cannot be reached, the practice boards, the guide and the example class still work, because they need only the static site.

## Run it

You need Node.js 22.18 or later.

```bash
npm install
npm run dev
```

That is enough for practice, the guide and the example class. For shared boards you also need Docker and the AWS CLI v2, which run the Amplify backend on your machine:

```bash
aws amplifygen3 local run
```

Open the address it prints.

## Test it

```bash
npm test
npm run typecheck
npm run test:backend
```

`npm test` checks the solver against hand-calculated circuits and checks that every board can be solved. `npm run test:backend` needs the local backend running. It signs up two test users on your machine, checks what teachers and students can and cannot reach, and deletes them.

After changing a circuit or the solver, run `npm run tables`. Texts about a board can hold a reading such as `{dcv a}`, which is filled in from those tables, so the numbers cannot drift from what the meter shows.

## Deploy it

```bash
aws login
aws amplifygen3 deploy
```

This builds the site, applies `migrations/` and prints the preview address. Add `-e production` for the live site.

On Amplify's free plan an unused backend pauses after 7 days, and backend time is limited each month. An open class page stops asking for updates after 10 quiet minutes. `aws amplifygen3 backend resume` starts it again.

## Limits

- The circuits are simulated. Real boards also fail through bad joints, heat and damage that this does not model.
- Each board has exactly one fault.
- One account can keep 50 boards and 1,000 attempts. A board takes up to 200 students, and up to 60 can start in one minute.
- Anyone with a board's code can start an attempt under any name, so replays suit practice and discussion, not exams.

## Built with

AWS Amplify Gen 3, the AWS Agent Toolkit with its Amplify skill, and Claude Code. The toolkit's install log is in `docs/agent-toolkit-proof.txt`.

## Licence

MIT. See [LICENSE](LICENSE).
