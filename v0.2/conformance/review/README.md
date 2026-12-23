# The sources of the review experiment, in the form of version 0.1

The review experiment of phase 1 gave 20 small Kavana projects to a real reviewer agent: ten clean, and ten with one planted flaw. The experiment itself, with the answers of the reviewers and their scores, is in `conformance/review` at the root of the repository, and its report, in Hebrew, is in `docs/experiments/phase-1-review.md` there.

This folder holds the same 20 sources, written in the form of Kavana 0.1 (`webpart("...")`, `WebpartsCommon.`). No reviewer was run on them yet. They are here for the tests of the tool, which read nothing from outside this folder.

| Path | What it is |
|---|---|
| `cases/case-01` … `case-20` | The 20 projects: `kavana.json` and `src/`, as a user would write them |
| `expected.json` | Which cases are flawed, where the flaw sits, and which words a finding must use to count. A reviewer must never see this file |
| `make-cases.cjs` | Writes the 20 sources and `expected.json` |
| `score.mjs` | Applies an answer of a reviewer with the tool's own code and scores it against `expected.json` |
| `fingerprints.json` | The fingerprint of each of the 20 sources, as the tool computes it |
| `fingerprints.mjs` | Compares the fingerprints of today with that file, or writes the file again |

## What the tests do with it

`ide-src/test3.mjs` uses this folder twice:

- **A review stays valid when the tool changes.** A saved review is tied to the fingerprint of the source it was written for. The test computes the 20 fingerprints and compares them with `fingerprints.json`, so that a change of the tool that moves a fingerprint by accident is seen. The file is written again only when a change of the language is meant to move them:

  ```
  node v0.2/conformance/review/fingerprints.mjs --write
  ```

- **The scoring script.** The test gives `score.mjs` made-up answers on a copy of the cases, and checks what it scores.
