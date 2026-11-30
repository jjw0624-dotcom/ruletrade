# Composable Blocky grammar contract

## AssetSet expressions

`Group` and `Subgroup` are compatible AssetSet inputs. `Filter AssetSet`, `Top N AssetSet`, `Bottom N AssetSet`, random selection/filter, union, intersection and difference all output an anonymous `AssetSet`; none allocates capital. An AssetSet may nest in another AssetSet operation or be supplied directly to an Investment only when the subsequent weighting policy is explicit.

## Evaluation context

`Candidate close`, `Candidate return`, and `Candidate RSI` output `CandidateValue` only inside an AssetSet operation. `candidate A > B` turns this into an `AssetPredicate`. It cannot attach to a strategy-level `IF` as though it were global `Truth`. `Any`, `All`, and `N-of-M` explicitly aggregate an AssetSet + AssetPredicate into strategy-level `Truth`.

## Random contract

`Random N` selects exactly N members. Its explicit seed, redraw scope (`per evaluation`, `per schedule`, or `per strategy`), shortage policy, stable asset ordering, and evaluation identity are committed Canonical meaning. Reference execution and native LEAN lowering replay that meaning and emit visible Evidence. `Random Filter` independently retains each member with probability P; it is a distinct Working Draft operation and does not inherit Random N execution support.

## Capability boundary

`Random N` is a verified Builder path from typed Blockly composition through `SemanticProgramV2`, reference execution, native LEAN lowering, Evidence, and Canonical reprojection. Other newly registered anonymous AssetSet primitives remain Working Draft grammar unless separately marked verified. Their typed connections and serialization do not by themselves claim execution support. Existing verified Group/Choose/Investment paths remain unchanged.
