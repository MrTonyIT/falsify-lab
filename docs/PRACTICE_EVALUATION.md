# Two Sum practice evaluation · v0.4.0

The release includes 29 fixed cases across five exercises. This experiment measures the Two Sum checker on ten deliberately faulty functions and two correct controls. It uses no model or external service.

| Suite | Inputs per solution | Faulty functions detected / 10 | Correct controls rejected / 2 |
| --- | ---: | ---: | ---: |
| v0.3.0 fixed cases | 4 | 6 | 0 |
| First revision | 8 | 9 | 0 |
| Shipped v0.4.0 fixed cases | 9 | 10 | 0 |
| Exhaustive small domain | 265 | 8 | 0 |

**How the suite changed.** A solution that discarded zero passed all four original cases. Another stopped searching after four positions. The first revision detects both. A deliberately faulty function that rejects arrays of ten or more elements still passed the eight-case revision. The ninth input has twelve elements and its unique solution uses the final two positions. The 10/10 figure is an in-sample regression result. The functions and known failures informed case selection.

**Independent checks.** One control scans with a map; the other examines all index pairs and returns the answer in reverse order. Every faulty function has a concrete witness with a unique pair. The evaluator independently counts pairs for each fixture and reconstructs the entire small-input domain. The browser suite separately runs the real worker with a faulty example, reveals a hint, checks a learner-provided input and runs a corrected answer through all 265 inputs.

**What the search covers.** The domain contains every length-two or length-three array over the five integers from −2 through 2, paired with each target having exactly one valid index pair. The search stops on the first mismatch or execution error and reports the tested count. When all cases pass it has exhausted this finite domain. Both defects involving longer arrays survive this search.

**Random comparison.** We sampled distinct valid inputs from that same small domain using partial Fisher–Yates shuffles and Mulberry32 seeds 1 through 32. At budgets of 4, 8 and 9 inputs the average numbers of detected faulty functions were respectively 6.72, 7.72 and 7.75 out of ten. Random inputs and the fixed suite have different length and value ranges. This comparison describes the observed panel; it cannot establish a generally superior generation method.

## Reproduce from a source checkout

```sh
npm ci
npm run evaluate:two-sum
npm run build
npm run test:leetcode
```

The first command after installation prints results by suite, the names of surviving functions, both control results and per-seed counts. The browser check requires Playwright Chromium or an installed Chrome. The official AI benchmark still requires a reviewed corpus, configured provider and separately measured model runs. Human learning outcomes are also unmeasured. [User pilot](COMMUNITY_PILOT.md) · [Official run protocol](OFFICIAL_RUN.md)
