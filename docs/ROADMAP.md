# Research and engineering roadmap

Status: proposed work, not completed capabilities. Prioritize credible execution and
correct conclusions before adding languages or publishing a public service.

## P0 — Correctness and real execution

- [x] Build both Docker images and run all real integration tests. The workflow records
      image identities and toolchain versions. [Verified run](https://github.com/MrTonyIT/falsify-lab/actions/runs/46155810595)
- [x] Store reference provenance in new runs and display it with the checker. Corpus references carry author and acceptance declarations. Custom references carry their supplied source.
- [x] Require explicit token or line comparison for custom single-answer tasks. Reject unsupported checker profiles and declared excluded categories.
- [ ] Distinguish Java/Node internal memory failures and other infrastructure failures
      from algorithmic crashes. Verify with targeted real programs.
- [x] Persist local web reservations before provider dispatch, support manual reconciliation, and test simultaneous run admission.

Exit criterion: a reviewed supported-problem contract and reproducible real executions
without known misclassification in the test corpus; all unverified scope stated explicitly.

## P1 — Scientific contribution and evaluation

- [ ] Produce a related-work comparison including EvalPlus, CodeContests-O and CodeHacker.
- [ ] Define falsifiable hypotheses and the exact additional contribution over prior work.
- [ ] Curate correct and incorrect human submissions with reviewed validators/checkers;
      exclude duplicate source/algorithm families and document provenance.
- [ ] Compare random/structured generation, independent LLM samples and feedback loops
      with explicit call, token, time and monetary budgets.
- [ ] Report bug discovery, false accusations, invalid/inconclusive cases, time and cost;
      cluster uncertainty by problem and justify sample size.
- [ ] Freeze selection before held-out evaluation; assess contamination and performance
      on new problems, not only unseen submissions to known problems.
- [ ] Preserve model responses, runtime identity and evidence for independent replication.
- [ ] Investigate constraint-preserving counterexample reduction and transfer of tests
      across submissions. Treat these as hypotheses, not established novelty.

Relevant research (starting points, not an exhaustive literature review):

- https://arxiv.org/abs/2305.01210 — EvalPlus
- https://arxiv.org/abs/2601.13682 — CodeContests-O
- https://arxiv.org/abs/2602.20213 — CodeHacker

## P2 — User value

- [x] Provide a local entry point for competitive-programming learners.
- [x] Bundle signed-sum and array-maximum exercises with validators, references, custom-input practice and explanations for each scripted attempt.
- [ ] Evaluate whether small counterexamples and progressive hints improve debugging and learning.
      The [learner pilot](COMMUNITY_PILOT.md) defines the first observation protocol.
- [ ] Measure time to first useful result, successful fixes, repeat use and cost per verified useful bug.
- [ ] Review translated terminology with fluent users; expand coverage based on observed demand.

## P3 — Public service readiness

- [ ] Authentication, per-user authorization and data separation.
- [ ] Durable queue, cancellation, quotas, per-user budgets and recovery.
- [ ] Independent sandbox/security review and dependency remediation.
- [ ] Explicit source-transmission/retention controls and observability without secret leakage.
- [ ] Capacity/cost measurements, operational runbooks and reviewed release criteria.

The project is not currently certified for public multi-tenant deployment. Interface
localization and the presence of runtime adapters do not satisfy these criteria.
