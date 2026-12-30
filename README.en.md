# Open Computational Classroom · OCC

[**Try OCC online**](https://moodykeke-edu.github.io/open-computational-classroom/?lang=en)　·　[中文](README.md)　·　[Teacher kit][classroom]　·　[Student kit][student]　·　[Print by language][print]　·　[Editable materials][knowledge]

**Draw a ▲ on the board. Which way does it point?**

Give the class a moment. If someone says “north”, write that down. Now suppose the class next door uses the same triangle for “west”. Who got it wrong?

![At generation 24, group 0 sends a triangle for north. The listener from group 1 reads it as west. All four messages are misread.](gallery/signals.png)

*Both teams could give perfect directions. Then they swapped listeners.*

OCC is a set of twelve bilingual lessons and fourteen interactive labs for teaching computational thinking. Copy the folder to the computers at school. You can unplug the network, change a rule and pass the experiment to a classmate to run again.

[Play the directions game](https://moodykeke-edu.github.io/open-computational-classroom/classroom/index.html?lang=en#convention)　·　[15-minute pilot](PILOT.md)　·　[The story behind OCC](STORY.md)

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

This is our [first public classroom preview, v0.30.0][release]. If you had to stop and guess what a button did, [tell us where][feedback]. What did you click, what did you expect and what happened? **Use invented examples. Keep names, school details, student work and identifying screenshots private.** See [security and privacy](SECURITY.md).

A counterexample, a more natural translation or a failing test makes a useful contribution. See [Contributing](CONTRIBUTING.md). To run the checks, use Node.js 24 and Python 3.12 or later from the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

### People, tools and reuse

People started OCC and maintain it. The maintainers worked extensively with ChatGPT (including Codex), DeepSeek and other tools on lesson design, implementation and review. People make the teaching and release decisions. No AI service is needed in the classroom.

The code is [MIT licensed](LICENSE). Original lessons and illustrations are [CC BY 4.0](CONTENT-LICENSE.txt). Adapt them, credit the source and tell readers what you changed. See the separate notices for the [editor and fonts](vendor/NOTICE.txt), [ant](THIRD-PARTY-ANT.txt) and [Life](THIRD-PARTY-LIFE.txt).

[classroom]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Classroom-0.30.0.zip
[student]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Student-0.30.0.zip
[print]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Print-0.30.0.zip
[knowledge]: https://github.com/moodykeke-edu/open-computational-classroom/releases/download/v0.30.0/OCC-Knowledge-0.30.0.zip
[release]: https://github.com/moodykeke-edu/open-computational-classroom/releases/tag/v0.30.0
[feedback]: https://github.com/moodykeke-edu/open-computational-classroom/issues/new?template=experiment.md
