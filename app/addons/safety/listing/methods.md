Traceability is counting. A requirement holds a stage when it is linked to a design, that design to an implementation, the requirement to a test, and every such test has a recorded result; a requirement with children holds a stage only when every child does. The gaps are the missing links, in both directions.

The FMEA multiplies severity, occurrence and detection into a risk priority number and flags a row at or above your limits. The rating scales are your team's own.

A fault tree is solved exactly. The minimal cut sets come from the top-down expansion of Fussell and Vesely with absorption. The top event probability is computed by factoring on every repeated event, so an event used in two places is never counted twice; the sum of the cut sets and the min cut upper bound are shown beside it. Birnbaum, criticality, Fussell-Vesely (the cut-set form), risk achievement worth and risk reduction worth are given for each event.

The FMEDA splits each part's failure rate over its failure modes. A mode that can violate the safety goal by itself leaves a single-point or residual rate after the coverage of its safety mechanism; the covered rest of a mode marked multi-point is latent to the extent the second coverage misses it. The single-point fault metric is one minus the single-point and residual sum over the safety-related rate; the latent fault metric is one minus the latent sum over what is left. The safe failure fraction is safe plus detected dangerous over all. The probability of failure on demand uses the channel mean down time with your proof test interval and repair time. These formulas come from public descriptions of ISO 26262-5, ISO 26262-10, IEC 61508-2 and IEC 61508-6, named with each result; the standards themselves were not read, and the PMHF is a published estimate.

The failure-rate roll-up adds quantity times duty times rate over the list: parts in series, each failing at a constant rate.

The threat analysis follows the structure described for ISO/SAE 21434 clause 15: a threat scenario takes the highest impact of its damage scenario and the highest feasibility of its attack paths, and the risk value is read from your matrix.

The history is a hash chain: each entry carries the SHA-256 hash of its own content and of the entry before it.
The handbook parts count is equation 1 of Appendix A of MIL-HDBK-217F: the sum over part classes of quantity times generic failure rate times quality factor, in failures per million hours for one environment.

A review is of one baseline. Each decision carries the SHA-256 of the review, the baseline's digest, the person, the decision, the comment and the time. A review is approved when every required reviewer's latest decision is approved, and current while the file still equals the baseline.

The zone checks are plain rules: every asset in one zone, every conduit between two different zones, an achieved level below the target is a gap, and a conduit below the stricter of its two zones on any requirement is flagged.
