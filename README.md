# PreGrade

Pokémon card pre-grader that runs in your phone's browser.

**Open it:** https://drunkpuppy-studio.github.io/card-grader

- Live camera guide: finds the card, checks light, glare, framing, angle, focus and steadiness, then captures automatically.
- Two-step check: confirm the card outline, then the edge and border lines (two per side).
- Measures centering to 0.01 mm, scores corner and edge whitening, and estimates PSA, BGS, CGC, SGC and TAG grades.

Estimates from photos, not a grading service. Saved results stay on your device.

## Source

- `src/app.html`: the UI and app logic; `src/cv.js`: card finding, borders, defects; `src/grade.js`: grading standards; `src/demo.js`: synthetic test cards.
- Build: `cd src && python3 build.py` writes `index.html` (everything inlined) and syntax-checks it.
- `tests/`: Node tests for the vision code and Playwright scripts for the app flows (they expect a local server on port 8768 and some fixtures under /tmp; see each file).
