# Echo Trace evaluation

36 generated manifests, seed 41. Each run includes 24 affected batches and 12 clean controls. Offline, synthetic history. Each strategy stops at its first mismatch or the common budget. Unresolved affected batches are misses. No shipment holds are issued. All counts below come from the executable evaluation in api/verifier.py.

## Budget of 1

| Strategy | First hit /24 | Missed /24 | Checks across finds | Finds | Clean checks /12 batches | False holds |
|---|---:|---:|---:|---:|---:|---:|
| Packing order | 5 | 19 | 5 | 5 | 12 | 0 |
| Fixed rule | 9 | 15 | 9 | 9 | 12 | 0 |
| Echo Trace | 11 | 13 | 11 | 11 | 12 | 0 |
| Memory off | 5 | 19 | 5 | 5 | 12 | 0 |
| Updated rule | 16 | 8 | 16 | 16 | 12 | 0 |

## Budget of 2

| Strategy | First hit /24 | Missed /24 | Checks across finds | Finds | Clean checks /12 batches | False holds |
|---|---:|---:|---:|---:|---:|---:|
| Packing order | 5 | 16 | 11 | 8 | 24 | 0 |
| Fixed rule | 9 | 10 | 19 | 14 | 24 | 0 |
| Echo Trace | 11 | 12 | 13 | 12 | 24 | 0 |
| Memory off | 5 | 16 | 11 | 8 | 24 | 0 |
| Updated rule | 16 | 8 | 16 | 16 | 24 | 0 |

## Budget of 4

| Strategy | First hit /24 | Missed /24 | Checks across finds | Finds | Clean checks /12 batches | False holds |
|---|---:|---:|---:|---:|---:|---:|
| Packing order | 5 | 0 | 68 | 24 | 48 | 0 |
| Fixed rule | 9 | 0 | 57 | 24 | 48 | 0 |
| Echo Trace | 11 | 0 | 58 | 24 | 48 | 0 |
| Memory off | 5 | 0 | 68 | 24 | 48 | 0 |
| Updated rule | 16 | 0 | 47 | 24 | 48 | 0 |

## Stress cases

144 synthetic batches, seed 1729. Each of eight groups includes 12 mismatches and six clean controls. Routing varies between 06 and 08. Some mismatches occur elsewhere by design. These cases test policy behavior under simulated recall. They do not measure the Hindsight service. First hits and misses refer to affected batches. Checks include unsuccessful attempts and clean batches.

### Up to 1 checks

| Group | Strategy | First hits | Misses | All checks |
|---|---|---:|---:|---:|
| All stress cases | Packing order | 24 | 72 | 144 |
| All stress cases | Fixed rule | 26 | 70 | 144 |
| All stress cases | Echo Trace | 29 | 67 | 144 |
| All stress cases | Memory off | 24 | 72 | 144 |
| All stress cases | Updated rule | 35 | 61 | 144 |
| Changed handoff | Packing order | 4 | 8 | 18 |
| Changed handoff | Fixed rule | 4 | 8 | 18 |
| Changed handoff | Echo Trace | 9 | 3 | 18 |
| Changed handoff | Memory off | 4 | 8 | 18 |
| Changed handoff | Updated rule | 9 | 3 | 18 |
| Missing revision | Packing order | 2 | 10 | 18 |
| Missing revision | Fixed rule | 2 | 10 | 18 |
| Missing revision | Echo Trace | 2 | 10 | 18 |
| Missing revision | Memory off | 2 | 10 | 18 |
| Missing revision | Updated rule | 10 | 2 | 18 |
| Conflicting notes | Packing order | 3 | 9 | 18 |
| Conflicting notes | Fixed rule | 2 | 10 | 18 |
| Conflicting notes | Echo Trace | 3 | 9 | 18 |
| Conflicting notes | Memory off | 3 | 9 | 18 |
| Conflicting notes | Updated rule | 3 | 9 | 18 |
| Expired route | Packing order | 3 | 9 | 18 |
| Expired route | Fixed rule | 6 | 6 | 18 |
| Expired route | Echo Trace | 3 | 9 | 18 |
| Expired route | Memory off | 3 | 9 | 18 |
| Expired route | Updated rule | 3 | 9 | 18 |
| Healthy checks | Packing order | 2 | 10 | 18 |
| Healthy checks | Fixed rule | 2 | 10 | 18 |
| Healthy checks | Echo Trace | 2 | 10 | 18 |
| Healthy checks | Memory off | 2 | 10 | 18 |
| Healthy checks | Updated rule | 3 | 9 | 18 |
| Unrelated site | Packing order | 5 | 7 | 18 |
| Unrelated site | Fixed rule | 7 | 5 | 18 |
| Unrelated site | Echo Trace | 5 | 7 | 18 |
| Unrelated site | Memory off | 5 | 7 | 18 |
| Unrelated site | Updated rule | 5 | 7 | 18 |
| Unrelated restart | Packing order | 4 | 8 | 18 |
| Unrelated restart | Fixed rule | 2 | 10 | 18 |
| Unrelated restart | Echo Trace | 4 | 8 | 18 |
| Unrelated restart | Memory off | 4 | 8 | 18 |
| Unrelated restart | Updated rule | 1 | 11 | 18 |
| Normal traffic | Packing order | 1 | 11 | 18 |
| Normal traffic | Fixed rule | 1 | 11 | 18 |
| Normal traffic | Echo Trace | 1 | 11 | 18 |
| Normal traffic | Memory off | 1 | 11 | 18 |
| Normal traffic | Updated rule | 1 | 11 | 18 |

### Up to 2 checks

| Group | Strategy | First hits | Misses | All checks |
|---|---|---:|---:|---:|
| All stress cases | Packing order | 24 | 47 | 264 |
| All stress cases | Fixed rule | 26 | 46 | 262 |
| All stress cases | Echo Trace | 29 | 44 | 259 |
| All stress cases | Memory off | 24 | 47 | 264 |
| All stress cases | Updated rule | 35 | 42 | 253 |
| Changed handoff | Packing order | 4 | 5 | 32 |
| Changed handoff | Fixed rule | 4 | 7 | 32 |
| Changed handoff | Echo Trace | 9 | 2 | 27 |
| Changed handoff | Memory off | 4 | 5 | 32 |
| Changed handoff | Updated rule | 9 | 2 | 27 |
| Missing revision | Packing order | 2 | 6 | 34 |
| Missing revision | Fixed rule | 2 | 6 | 34 |
| Missing revision | Echo Trace | 2 | 6 | 34 |
| Missing revision | Memory off | 2 | 6 | 34 |
| Missing revision | Updated rule | 10 | 2 | 26 |
| Conflicting notes | Packing order | 3 | 4 | 33 |
| Conflicting notes | Fixed rule | 2 | 6 | 34 |
| Conflicting notes | Echo Trace | 3 | 4 | 33 |
| Conflicting notes | Memory off | 3 | 4 | 33 |
| Conflicting notes | Updated rule | 3 | 4 | 33 |
| Expired route | Packing order | 3 | 6 | 33 |
| Expired route | Fixed rule | 6 | 4 | 30 |
| Expired route | Echo Trace | 3 | 6 | 33 |
| Expired route | Memory off | 3 | 6 | 33 |
| Expired route | Updated rule | 3 | 6 | 33 |
| Healthy checks | Packing order | 2 | 6 | 34 |
| Healthy checks | Fixed rule | 2 | 6 | 34 |
| Healthy checks | Echo Trace | 2 | 6 | 34 |
| Healthy checks | Memory off | 2 | 6 | 34 |
| Healthy checks | Updated rule | 3 | 8 | 33 |
| Unrelated site | Packing order | 5 | 6 | 31 |
| Unrelated site | Fixed rule | 7 | 3 | 29 |
| Unrelated site | Echo Trace | 5 | 6 | 31 |
| Unrelated site | Memory off | 5 | 6 | 31 |
| Unrelated site | Updated rule | 5 | 6 | 31 |
| Unrelated restart | Packing order | 4 | 6 | 32 |
| Unrelated restart | Fixed rule | 2 | 6 | 34 |
| Unrelated restart | Echo Trace | 4 | 6 | 32 |
| Unrelated restart | Memory off | 4 | 6 | 32 |
| Unrelated restart | Updated rule | 1 | 6 | 35 |
| Normal traffic | Packing order | 1 | 8 | 35 |
| Normal traffic | Fixed rule | 1 | 8 | 35 |
| Normal traffic | Echo Trace | 1 | 8 | 35 |
| Normal traffic | Memory off | 1 | 8 | 35 |
| Normal traffic | Updated rule | 1 | 8 | 35 |

### Up to 4 checks

| Group | Strategy | First hits | Misses | All checks |
|---|---|---:|---:|---:|
| All stress cases | Packing order | 24 | 0 | 426 |
| All stress cases | Fixed rule | 26 | 0 | 425 |
| All stress cases | Echo Trace | 29 | 0 | 417 |
| All stress cases | Memory off | 24 | 0 | 426 |
| All stress cases | Updated rule | 35 | 0 | 408 |
| Changed handoff | Packing order | 4 | 0 | 51 |
| Changed handoff | Fixed rule | 4 | 0 | 53 |
| Changed handoff | Echo Trace | 9 | 0 | 42 |
| Changed handoff | Memory off | 4 | 0 | 51 |
| Changed handoff | Updated rule | 9 | 0 | 42 |
| Missing revision | Packing order | 2 | 0 | 55 |
| Missing revision | Fixed rule | 2 | 0 | 56 |
| Missing revision | Echo Trace | 2 | 0 | 55 |
| Missing revision | Memory off | 2 | 0 | 55 |
| Missing revision | Updated rule | 10 | 0 | 40 |
| Conflicting notes | Packing order | 3 | 0 | 50 |
| Conflicting notes | Fixed rule | 2 | 0 | 53 |
| Conflicting notes | Echo Trace | 3 | 0 | 50 |
| Conflicting notes | Memory off | 3 | 0 | 50 |
| Conflicting notes | Updated rule | 3 | 0 | 50 |
| Expired route | Packing order | 3 | 0 | 52 |
| Expired route | Fixed rule | 6 | 0 | 47 |
| Expired route | Echo Trace | 3 | 0 | 52 |
| Expired route | Memory off | 3 | 0 | 52 |
| Expired route | Updated rule | 3 | 0 | 52 |
| Healthy checks | Packing order | 2 | 0 | 53 |
| Healthy checks | Fixed rule | 2 | 0 | 55 |
| Healthy checks | Echo Trace | 2 | 0 | 53 |
| Healthy checks | Memory off | 2 | 0 | 53 |
| Healthy checks | Updated rule | 3 | 0 | 55 |
| Unrelated site | Packing order | 5 | 0 | 54 |
| Unrelated site | Fixed rule | 7 | 0 | 47 |
| Unrelated site | Echo Trace | 5 | 0 | 54 |
| Unrelated site | Memory off | 5 | 0 | 54 |
| Unrelated site | Updated rule | 5 | 0 | 54 |
| Unrelated restart | Packing order | 4 | 0 | 52 |
| Unrelated restart | Fixed rule | 2 | 0 | 55 |
| Unrelated restart | Echo Trace | 4 | 0 | 52 |
| Unrelated restart | Memory off | 4 | 0 | 52 |
| Unrelated restart | Updated rule | 1 | 0 | 56 |
| Normal traffic | Packing order | 1 | 0 | 59 |
| Normal traffic | Fixed rule | 1 | 0 | 59 |
| Normal traffic | Echo Trace | 1 | 0 | 59 |
| Normal traffic | Memory off | 1 | 0 | 59 |
| Normal traffic | Updated rule | 1 | 0 | 59 |

## First-hit overlap across affected stress cases

| Group | Both | Echo Trace alone | Updated rule alone | Neither |
|---|---:|---:|---:|---:|
| All stress cases | 24 | 5 | 11 | 56 |
| Changed handoff | 9 | 0 | 0 | 3 |
| Missing revision | 2 | 0 | 8 | 2 |
| Conflicting notes | 3 | 0 | 0 | 9 |
| Expired route | 3 | 0 | 0 | 9 |
| Healthy checks | 1 | 1 | 2 | 8 |
| Unrelated site | 5 | 0 | 0 | 7 |
| Unrelated restart | 0 | 4 | 1 | 7 |
| Normal traffic | 1 | 0 | 0 | 11 |

The maintained rule can win. It receives the valid procedure directly while retrieval can lack support. This small synthetic distribution is a regression exercise and has no field accuracy or savings interpretation.
