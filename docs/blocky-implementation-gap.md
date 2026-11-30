# Blocky implementation gap

## Implemented in this change

- typed anonymous AssetSet composition: filter, top/bottom N, random exact-N, random independent filter, union/intersection/difference;
- candidate-scoped values and predicates distinct from strategy-level Truth;
- aggregate Any/All/N-of-M and AssetSet count;
- deterministic Random N Canonical meaning, reference replay, native LEAN lowering, Evidence, active-graph compilation, Inspector editing, Canonical reprojection, and Blockly serialization;
- case-level corpus, reproducible classification, and conservative capability accounting.

## Explicitly not claimed

- Random Filter, bottom-N, set algebra, and the remaining anonymous AssetSet primitives are not yet committed `SemanticProgramV2` operations or lowerable execution;
- Random N evidence does not imply independent-probability Random Filter support;
- options, pair/model/fundamental data, event calendars, execution policies, and external discretionary judgments remain outside this package;
- no numerical threshold, timeframe, provider, risk, allocation, or order policy was inferred from corpus prose.

## Measured result

The source denominator remains exactly 169. The original P0 grammar made 44 fragments additionally draftable as typed compositions. Seeded exact-N selection has since crossed the execution boundary with reference, LEAN, Builder, and CI evidence; the remaining draft-only fragments keep their original conservative classification.
