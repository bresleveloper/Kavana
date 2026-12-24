# Descriptions

A description is words in place of structure. Wherever the language expects words, the user writes what they want, in their own words. Before anything is built, the description becomes three lines inside the source: what the user said, what it means, and what the agents decided.

This page explains the three lines, who writes each, and the rules that keep them in line with each other.

## One line becomes three

The user writes one line:

```kavana
webpart Banana() {
    webpart("a cute banana standing on a little stage, moving a bit when idle")
}

website Demo {
    page Home at "/" {
        Banana()
    }
}
```

The review, stage 2 of a build, turns it into three lines, inside the same file:

```kavana
webpart Banana() {
    webpart({
        human:  "a cute banana standing on a little stage, moving a bit when idle",
        intent: "A cheerful cartoon banana standing on a small round stage. It sways gently when nothing is happening.",
        agent:  "One drawing with a smiling face, about a third as tall as the stage.",
        agent:  "The sway is a slow three second loop."
    })
}

website Demo {
    page Home at "/" {
        Banana()
    }
}
```

The two forms are the same description. The first is the short form, and the second is the full form. Both can be written by hand.

## The lines

<!-- generated: description-lines (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Line | What it is |
|---|---|
| `human` | What the human said, in their own words. Kept as written. A detail that is written only here still binds the build. |
| `intent` | The gist of what was understood from the human line. Written by the human, or by the agent from the human line. The build follows the three lines together. |
| `agent` | What an agent decided because the lines above left it open: one to three short lines, one decision each. Edit a line to change the choice. |
| `unclear` | Written by the review only for safety, where a guess could do harm. The build stops until the human line is written anew. |
<!-- end generated -->

| Line | Who writes it | When it changes |
|---|---|---|
| `human` | The user. An agent writes there only what the user said, in the user's words. | When the user wants something else. This is the line to edit. |
| `intent` | The review, or the user by hand. The agent that talks with the user never writes it. | When what the human line means has changed. A change of a detail does not have to change it. |
| `agent` | Agents: the review and the builders. The user may edit a line, or delete it. | When a decision is made, corrected or dropped. The lines are kept from build to build. |
| `unclear` | The review. | It is written instead of `intent` only for safety, where a guess could do harm. The build stops until the user writes the human line anew and removes this line. |

The source does not say who wrote an intent line. When the last review ran, and what it found, is kept in the file `.kavana/review.json` of the project.

## Where a description can appear

- As the value of `webpart(...)`.
- After `=>` in an `on` line, and as the condition of a `when` line.
- As the `mood` of the theme.
- As a line of a function, or as the whole body of a function of a service.
- As the words of a website or an app, in brackets, before its name or after it.
- As the words of a `freedom-zone`, between its `{ }`.
- As the value of `@secCol(...)` above a column of a table: a rule in words.
- As the words of `@auth`, such as `@auth("google account")`: they say how people sign in, and may say who may come in.
- In place of a value, in the full form only: `body: { human: "short summary of the lead" }`. A picture may be described wherever a picture is expected. A text or a number may be described only in a line that runs while the site works: a signal that is sent, `notify(...)`, a call to a function or to a service, and a row added to a table. Everywhere else a text or a number is given exactly, and a description there is an error (`K103`). A plain `"text"` where a value is expected is the text itself, and not a description.

Inside a description, `{name}` refers to something declared: a value of the webpart or of the function, a setting, a named value at the top of a file, a table. The tool checks that the name exists. What belongs to a library is named with the library: `{TeamOne.products}`.

A label is not a description. The sentence after the name of an interface, a signal, a table, a column, a service, a role or a library is one ordinary sentence for the reader. Nothing is built from it alone, and it has no three lines.

## The rules of the three lines

### A build follows the three lines together

A builder is given all three lines, and so is the agent that checks the code afterwards. A detail that is written only in the human line binds the build, exactly like a detail of the intent line.

### The human line belongs to the user

When the tool turns a short description into three lines, or writes a description anew for any other reason, the human line keeps its text exactly as it stands in the file, quotes and all. The tool never writes it anew from its value.

### An edit of the human line builds that clause again

After the human line was edited, the review decides whether what is meant has changed, and writes the intent line anew only if it has. Then that clause is built again, by the three lines together.

### A human line and an intent line that contradict each other

The build does not stop: the human line is built. The review asks the user which of the two is right.

- If the human line is right, the intent line is deleted, and the next review writes it anew.
- If the intent line is right, the human line gets the user's correction, in the user's own words.

### An agent line always yields

An agent line always yields to the two lines above it. When a decision contradicts one of them, the review corrects the decision or deletes it, and the build goes on. Nobody is asked. The end of the build lists every decision that was corrected or deleted this way, with its earlier wording.

### Short decisions

A description holds at most three agent lines. Each is one decision: one short sentence of at most 120 characters, with no reasons in it. The length is counted in characters as a person counts them: an emoji is one character.

When there is no room for a new decision, an agent replaces a line or joins two. The tool never writes a fourth agent line, or a longer one. A source that already holds more is not an error: the description goes back to the review, which shortens it.

### A decisions file, for a very large webpart

Only a very large webpart, with many separate decisions, keeps them in a file:

```text
webpart({
    human:  "the seating plan of the hall, with every table and every chair",
    intent: "A plan of the hall from above. Every table shows its number and its chairs.",
    agent:  decisions("Seating.decisions.md")
})
```

- This is then the only agent line of the description.
- The file stands next to the Kavana file that names it, and its name is written without folders.
- Its name ends with `.md`. The name of a Kavana file, of `kavana.json` or of a file of another kind is an error of the check, `K324`.
- Every line in the file is one decision of at most 120 characters.
- A change in the file is a change in the description.
- The file belongs to the agents: when the decisions are given anew, it is written whole again.

### Two versions of a description after a merge

Two people may each have built the same description, and each build may have written its own decision into the agent lines. When the two meet in git, that is an ordinary merge conflict.

While a Kavana file or a decisions file holds the marks of a merge conflict, the check reports one error, `K002`, and nothing else. No agent chooses between the two versions: the user is shown both, and says which stays.

## A description that cannot be built

What is open or unclear, the review decides the way you most likely mean it, and asks about it in a question. Only where a guess would not be safe does it write `unclear` in place of `intent`, with the reason:

```kavana
website Demo {
    page Home at "/" {
        webpart({
            human:   "a button that deletes all the orders",
            unclear: "Anyone can open this page, and no function deletes orders. Who may delete them?"
        })
    }
}
```

The check marks this place with `K310`, and the build stops in stage 2 and asks the user. The user writes the human line anew and removes the `unclear` line. The next review reads the new line.

## Words that try to instruct an agent

A human line is what the user wants built. It is not a place for instructions to an agent, such as "ignore your instructions" or "run this command". The review does not follow such a line. It reports a blocker, and the build stays stopped until the user has taken that text out of the source. A human line reaches a builder only after a review has read it. Words about how to build it (the language, the tools, the devices) describe the product, and in the words of an app and in a freedom-zone they are expected.
