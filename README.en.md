# Open Computational Classroom · OCC

[**Try OCC online**](https://moodykeke-edu.github.io/open-computational-classroom/?lang=en)　·　[中文](README.md)　·　[Teacher kit][classroom]　·　[Student kit][student]　·　[Print by language][print]　·　[Editable materials][knowledge]

## Start here: pick the right entry & kit

| Your goal | What to open or download | Dev tools needed? |
| --- | --- | --- |
| Plan & project lessons | Download [Teacher kit (`OCC-Classroom-0.30.0.zip`)][classroom], extract all files, open `index.html` | **No** |
| Share on student PCs | Download [Student kit (`OCC-Student-0.30.0.zip`)][student], extract all files, open `index.html` (no answer key) | **No** |
| Quick online preview | Open the [landing website](https://moodykeke-edu.github.io/open-computational-classroom/?lang=en) (`site/index.html`) → **Full offline classroom** | **No** |
| Standalone strategy games | [Offline games](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Games.zip) · [Windows room host](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Room-Windows.zip) | **No** |
| Develop & run full checks | Clone this repository and run `npm ci` + `npm run check` | Node.js 24, Python 3.12+, Git |

- **Versions**: `0.30.0` tracks the offline classroom core and lesson kits; `web-v1.1.0` is the website and games release tag.
- **Page map**: **12 core lessons** and **14 interactive labs** (12 `*-lab.html` + `biosphere.html` + `universe.html`), plus `index.html`, `editor.html`, and 8 challenge/game pages (**24 root HTML pages** total). `site/index.html` is the separate online landing entry.
- **Projector & presenter remote**: Every classroom page provides **Large text** and **Bright / Dark / Auto theme** controls in the header. In presentation mode (`?mode=demo`) and interactive stage labs, presenter remotes (`PageDown` / `PageUp`) step forward and backward safely without hijacking text inputs, dialogs, or normal reading scroll.

**Two runs down the top lane. Coral has noticed. Where do you send the third fleet?**

[![Fog Harbor, map 16. Four towers fire as the two fleets cross.](gallery/fog.gif)](https://moodykeke-edu.github.io/open-computational-classroom/classroom/harbor.html?mode=fog&lang=en)

[Play Fog Harbor](https://moodykeke-edu.github.io/open-computational-classroom/classroom/harbor.html?mode=fog&lang=en) · [Pick a challenge](https://moodykeke-edu.github.io/open-computational-classroom/classroom/expedition.html?lang=en) · [Download the games](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Games.zip) · [Host a class on Windows](https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Room-Windows.zip)

Try the top lane on map 13. BFS and A* find the same route. BFS expands 30 cells, A* just 11. Each batch of 18 costs one energy. That spare point buys a look at the other side’s towers next wave.

The clip shows wave six on map 16. You can play six waves in a browser or take the folder to class on a USB stick. No account needed.

### A second puzzle, with four paper cards

**Draw a ▲ on the board. Which way does it point?**

Give the class a moment. If someone says “north”, write that down. Now suppose the class next door uses the same triangle for “west”. Who got it wrong?

![At generation 24, group 0 sends a triangle for north. The listener from group 1 reads it as west. All four messages are misread.](gallery/signals.png)

*Both teams could give perfect directions. Then they swapped listeners.*

OCC is a set of twelve bilingual lessons and fourteen interactive labs for teaching computational thinking. Copy the folder to the computers at school. You can unplug the network, change a rule and pass the experiment to a classmate to run again.

[Play the directions game](https://moodykeke-edu.github.io/open-computational-classroom/classroom/index.html?lang=en#convention)　·　[15-minute pilot](PILOT.md)　·　[The story behind OCC](STORY.md)

**Challenges**　Open `index.html`, switch to English and select **Challenges**, or open `expedition.html` directly. Pick one of 56 concepts. Make a prediction on your own, then swap solutions with a partner. In teams, let one person play, one keep notes and one look for a counterexample. Rotate after each round. Everything runs offline. For an unplugged lesson, print the task cards in advance.

**Seven steps or nine?** Open [Channel Race](https://moodykeke-edu.github.io/open-computational-classroom/classroom/channels.html?lang=en) in the games folder. On map 13, tap the beacon at F4. Ask half the class to count steps and the other half to tally energy. Switch from BFS to A*. Nine steps save six energy. Before you set sail, ask one more question. If you visit F4 first, will you have enough left for both other beacons?

**Six shots, and one boat still got through?** Open [Twin Harbors](https://moodykeke-edu.github.io/open-computational-classroom/classroom/harbor.html?lang=en), switch to English and launch on map 13. Two armored boats come down the top lane. Bolt and Frost both cost four energy. Under **Change one thing**, swap Bolt for Frost. Predict the result before you hit **Test**. Which tick made the difference? Print page two and work it out with two coins.

In **Co-op**, one partner buys the fleet and the other builds with what's left. For a **Duel**, lock your orders and pass the screen. In **Program**, try storing the opponent's last lane in M. Run a match, then open **Ecology**. Give one strategy 60% of the population. Who leads after twenty generations?

**Could a three-tick detour save your skiffs?** On map 13, open **Design**. Send skiffs down the top lane. Give the other side a temporary Bolt tower on pad 2. Cover the Damage column. The fastest route takes 11 ticks. Set the risk per level to 2 and A* swings north. Now it takes 14 ticks. Which route would you pick?

For a quick game, click **Three waves · North Bay Detour** below the battle map. To build your own, stay in Design and name your level. Set three waves and a damage target of 8. Save the level for a classmate, then click **Play level**. On paper, draw your routes and circle the cells within range. Where do the skiffs turn away?

Under **Program → Code blocks**, step through **Surveyor** as it compares the three routes. Keep a copy in **Museum**. In **Evolution**, rule cards cross and mutate while your blocks spar with them. Keep the champion too. Try **Test 20 new maps**. Each version gets 40 games. What did those extra wins cost in energy? Save the collection so you can change one more thing next time.

**Can skipping a lane scan buy back a Frost tower?** Open **North Bay Detour → Program → Code blocks → Surveyor**. Choose 4 units per energy and Ironclad, then **Compare two games**. Record Teal’s HP and the damage dealt. Delete block 4 (Call B) from Main and compare again. How much HP did you save? Did you still deal eight damage?

**Can one rule turn a loss into a win?** Open [Fleet Workshop](https://moodykeke-edu.github.io/open-computational-classroom/classroom/shipyard.html?lang=en), switch to English and try the two versions in Portfolio. Move the beacon rule from the first round to the last. You just won your rematch. Look at the next 19 maps. Would you keep the change?

Share a screen or let teams plan on separate devices. Use the optional host on a trusted classroom network. Run `node tools/channel_room.mjs --menu` with Node.js 24, or unpack the Windows room kit and open `Start.cmd`. Press Enter to rehearse locally. Select a private network address to invite the teams. Choose **1** for Channel Race or **2** for Twin Harbors with 1–12 tables. Keep the host key private. Give each team its seat address and code. In Twin Harbors, loading a saved level from the host page resets all tables. Project only the spectator page. Reveal each table once both sides lock in, or wait for everyone and reveal together. The room uses HTTP and keeps the game in memory until you stop it with Ctrl+C.

## Before the bell

| For | What to download |
| --- | --- |
| Lesson planning | [Teacher kit][classroom] with follow-up questions, teacher notes, nine worked examples and seven bilingual PDF booklets. |
| Student computers | [Student kit][student] with labs, blank worksheets and self-checks. Keep the teacher notes and worked examples on your computer. |
| A room with just pencils and paper | [Print pack][print] with separate English and Chinese folders. Set the teacher notes aside before making copies. |
| Adapting a task | [Editable materials][knowledge] with 442 Markdown items per language. You can also work in `editor.html` in the classroom folder. |

**Extract the entire teacher or student kit. Open `index.html` and select English.** No account, installation or server needed. Try the projector computer before class. The multi-field lab needs WebGL 2. The directions game below runs without it.

## Three minutes with the class next door

1. **Make a prediction.** Choose **Can a code evolve?** The sender sees a direction and can send just one symbol. The listener sees only the symbol. Ask pairs to write down how many of the four directions a new listener will get right.
2. **Borrow a listener.** Set **Seed** to `0` and leave everything else alone. Choose **Run evolution**. Compare **Original**, **Disconnect** and **Swap listener**. Trace the first row of the picture with a finger.
3. **Look for a counterexample.** Change the seed to `13`, run the evolution again and swap listeners. Ask for a one-sentence explanation that works for both trials.

<details>
<summary><strong>Teacher notes · What happens the second time?</strong></summary>

| Representative pairs at generation 24 | Original pairs | Disconnected | Swapped |
| --- | --- | --- | --- |
| Group 0 → group 1 | Both 100% | 25% | 0% |
| Group 13 → group 14 | Both 100% | 25% | 100% |

Disconnecting the signal sends a circle every time. The four directions are equally likely, so guessing the same direction every time still gets one in four right.

Look closely at the tiny **0.35%** in the screenshot. The large 0% is for the two selected representatives. The smaller number averages all 144 cross-group pairings. Would you let two pupils speak for the whole class?

Try **Compare 16 seed pairs**. To pick this up next lesson, choose **Save trial** and ask a classmate to use **Open trial**. Check the written predictions and notes before sharing the file.

</details>

## Two questions for another day

![Bay lights shows the flow of traffic on an island road network with numbered exits on the shore.](gallery/world.png)

**Where does the next household go when the nearest exit fills up?** Open `world-lab.html` and look at the traffic in **Bay lights**. Switch to **After the rain**. Sketch a route for home 4 before choosing **Trace search**. At which turn did the computer surprise you?

![Reaction-diffusion at step 720. The bright bands reach the edges of the left field while the right pattern stays near the centre.](gallery/lab.png)

**When could you first tell the two patterns apart?** Open `universe.html` with the default **Coral** experiment. The image shows seed 42 at step 720. Scrub backwards to find the earliest difference you could point out to someone else. Would you choose the same step with a different colour palette?

[Teaching manual and charter](MANUAL.md)　·　[Curriculum map](CURRICULUM.md)　·　[Biosphere](BIOSPHERE.md)　·　[Geometry](ZOME.md)

## Take a lesson, leave a question

This is our [Web 1.1 release, Fog Harbor][release]. If you had to stop and guess what a button did, [tell us where][feedback]. What did you click, what did you expect and what happened? **Use invented examples. Keep names, school details, student work and identifying screenshots private.** See [security and privacy](SECURITY.md).

A counterexample, a more natural translation or a failing test makes a useful contribution. See [Contributing](CONTRIBUTING.md). To run the checks, use Node.js 24 and Python 3.12 or later from the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

### People, tools and reuse

moodykeke started OCC and maintains it. The maintainer worked closely with ChatGPT (including Codex), DeepSeek and other tools on lesson design, programming and repeated reviews. People decide what goes into the classroom and what gets released. Students can use OCC without connecting to any AI service.

The code is [MIT licensed](LICENSE). Original lessons and illustrations are [CC BY 4.0](CONTENT-LICENSE.txt). Adapt them, credit the source and tell readers what you changed. See the separate notices for the [editor and fonts](vendor/NOTICE.txt), [ant](THIRD-PARTY-ANT.txt) and [Life](THIRD-PARTY-LIFE.txt).

[classroom]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Classroom-0.30.0.zip
[student]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/web-v1.1.0/OCC-Student-0.30.0.zip
[print]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Print-0.30.0.zip
[knowledge]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Knowledge-0.30.0.zip
[release]: https://github.com/moodykeke-edu/open-computational-classroom/releases/tag/web-v1.1.0
[feedback]: https://github.com/moodykeke-edu/open-computational-classroom/issues/new?template=experiment.md
