# Explainable intelligence and its limits

No model is trained on synthetic data and presented as validated real-world AI. No paid service is needed. The local intelligence is deterministic and explainable:

- Skill score = latest eligible authored assessment or trainer-reviewed practical evidence. No self-reported ability, video views or simulated gain is verified evidence.
- Gap = max(required-current, 0). Priority = gap × requirement weight. Missing evidence provides zero attainment, not a claim that actual ability is zero.
- Role readiness = 100 × sum(weight × min(verified_score / required_score, 1)) / sum(weight). Requirements have strictly positive targets/weights. The supplied 60/80, 70/70, 45/90 equally weighted example yields 75%.
- Recommendations rank courses by weighted verified gaps they map to; incomplete prerequisite/history modeling is disclosed.
- What-If = illustrative +10 per mapped skill per distinct selected course, capped at 100. A hypothetical scenario record never modifies evidence. Owned-scenario comparison is supported by API.
- Freshness flags >=90 days since latest evidence without lowering the verified score.
- Adaptive assessment starts at difficulty 3; item score >80 increases, <60 decreases with a hint, otherwise stays. Bounds 1–5. Choose the nearest available unseen difficulty; cover all authored items. Final equal-weight score writes one evidence record. Seed coverage is small; thresholds are not configurable yet.
- Content drafting is local cloze deletion with alternatives drawn from the same material. Trainer editing/review is required. Generated practice/flashcards never change competency scores.
- Matching intersects gap skills with trainer-owned course mappings. Repeated-failure interventions offer learning support, not psychological judgments.
- Educational sampling lab uses a fixed-seed synthetic population and standard-library Monte Carlo calculations; it is not a competency predictor.

There is no semantic embedding model, deployed generative LLM, predictive-capacity model, calibration study or measured production AI accuracy. Those remain future work.
