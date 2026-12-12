# Materials Readiness

**One missing part can stop a refinery.** Four tools ask the four questions that matter, in order, about the same spare part, and hand each answer to the next.

**Live:** https://a-a-a124.github.io/materials-readiness/

| Step | Tool | Question |
|---|---|---|
| 1 | [SPOF Finder](https://a-a-a124.github.io/materials-readiness/spof/) | Is it a weak spot? |
| 2 | [Resilience Shield](https://a-a-a124.github.io/materials-readiness/shield/) | What breaks in a crisis? |
| 3 | [Materials Brain](https://a-a-a124.github.io/materials-readiness/brain/) | Is there another way? |
| 4 | [Procurement Advisor](https://a-a-a124.github.io/materials-readiness/advisor/) | Buy, or not? |

The home page plays the journey of one part through all four tools and ends in one decision. One shared bar on every page shows the four steps, where you are, the part you carry and the next step, so the four read as one system while each keeps its own colour and character.

## How it is built
- Each tool stays its own system: its page is copied unchanged, except that its links point at the site folders and the shared bar (`suite/`) is added.
- The home page's facts are **read from the tools' own pages** (`build/extract.cjs`), so it never says something a tool does not.
- Rebuild with `python build/build.py` (needs the four tool folders next to this one, Node and Microsoft Edge). Check with `node build/audit.cjs <site-url>` (every page, laptop and phone, no errors, nothing under the bar, no broken links) and `node build/barfit.cjs` (the bar fits at every width).

## Important
All parts, suppliers, stock and figures are **sample data** for a concept demonstration. Everything runs in the browser; no data leaves the computer.

Designed by Abdullah Aladhyani.
