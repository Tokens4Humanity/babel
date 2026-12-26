# Parish source captures

[Browse the public records](https://babel.tokens4humanity.com/church/coverage) · [Download the current JSON](https://babel.tokens4humanity.com/api/church/parishes) · [Methods and limitations](CHURCH.md#parish-coverage) · [Rebuild the archives](../scripts/parish_archive.py)

## Reading a record

The public [offline snapshot](../public/parish-pack.js) and online JSON share the same structure. Each entry in `rows` contains a jurisdiction key, local ID, parish label, location, source index, reported role and name pairs, observation date, collection method and an optional second source index. Resolve both indices against `urls`. Join the key to `units[].id` to see the country group, the source directory, the reported historical count and the date of the last attempt when available. `failures` identifies unsuccessful page lookups. The [tracker](../public/coverage.js) shows these separately from directory failures. A link can be unavailable even when a previous reading survives.

## 26 December 2026

The private R2 bucket `babel-church` holds the captures under `parishes/evidence/20261226/`. This register gives the latest uploaded baseline for each collection. Each archive contains `sha256.json` with a SHA-256 digest for every other member. The member count excludes the checksum manifest itself. For split archives join `.part001` through the final part in order before verifying the digest and extracting. All sizes refer to complete ZIP files. Raw pages can contain personal contact data, so they remain outside the public Git repository.

The `world` index identifies each jurisdiction. The `discovery` archive includes page bodies shared across other collections, including Poznań. Look for a cache key in a source record, or match the record’s source hash to a member digest. Review and audit collections contain proposed readings, corrections and processing logs. Some attempts have no captured body. When attribution is uncertain, consult the cited source page before using an assignment.

| Archive | Members | Bytes | Parts | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `au-19878465a3405112.zip` | 297 | 6,119,031 | 1 | `19878465a34051121d8a57c38ab4da049a87928f7e11b9119461d2f792e0840d` |
| `audit-14784d33f9d707b9.zip` | 2 | 115,483 | 1 | `14784d33f9d707b94ac51b21343cfc5ec0f4946d50eff74ffc467fe5acb957b1` |
| `br-9b222d64463a151b.zip` | 286 | 3,331,736 | 1 | `9b222d64463a151b92630803681a494b45059563471124ec73cf5b97a32c4cc8` |
| `confirm-71d7dd14b6349699.zip` | 2 | 45,814 | 1 | `71d7dd14b6349699b9d2839d1a420c2c08a8e9c43deba464a3f70c0c3735ee1a` |
| `countries-47fed7e2820912ac.zip` | 1,918 | 1,082,646 | 1 | `47fed7e2820912acda8eb1bf257e23958c4c29a90d9fc219bf6a672ece24943b` |
| `de-2ae457735e9cc99a.zip` | 48 | 857,438 | 1 | `2ae457735e9cc99a44c56890eef103f89c21cd91f4a95e280a57eb0bc7421718` |
| `detail-7895ce75e0cea72d.zip` | 1 | 360,501 | 1 | `7895ce75e0cea72d2645f6e75eea0a9199b1473c86dd17b47bdf822ed5e604f0` |
| `discovery-4b339255b5e1d589.zip` | 20,776 | 319,701,460 | 5 | `4b339255b5e1d58957f083bc39b5385141a19ab7265e6d95b1bef402a11ba3f4` |
| `es-e8dfde6f255b19e0.zip` | 167 | 1,417,035 | 1 | `e8dfde6f255b19e009c049fa7e6c6891bee2aeacb5db8141579cb8cbcce24639` |
| `extra-6752399dafb79a06.zip` | 5 | 70,095 | 1 | `6752399dafb79a06a3ab1235a28cfa6a84069ff090d5781294c68d5a7ebaaee8` |
| `followup-7a223c6980b8c1b6.zip` | 13 | 10,868 | 1 | `7a223c6980b8c1b6a93e7a831d0058ab4371b8748a8143f9356fde2cb74a8911` |
| `global-d8f76ce1f1c0f152.zip` | 7 | 42,859 | 1 | `d8f76ce1f1c0f15290cb388c8fc685de4657f0b194df1439119155b7628ff7f4` |
| `ie-bffecea7fc2daf82.zip` | 249 | 4,689,517 | 1 | `bffecea7fc2daf825125759db5b79245d4e315c70efb46e299f50dfa12ca8c27` |
| `intl-370e4acd0bf28ecc.zip` | 3,682 | 3,607,356 | 1 | `370e4acd0bf28ecc10e31cbdf382b38bf3f6f43920726c458c6700301af9b834` |
| `it-18348d796e06d965.zip` | 1,273 | 330,574,779 | 5 | `18348d796e06d965af89b281a4b07fe957046d37b2efc1130c2b1baaf4fdb4ae` |
| `jp-1561a38309d3f544.zip` | 259 | 1,896,110 | 1 | `1561a38309d3f5447f3ad9220147a139467884236e3300f3953fb935349c9ec3` |
| `linked-362ed09eb7a6f919.zip` | 2 | 148,219 | 1 | `362ed09eb7a6f9193df40a08ff3306a72974d27eeacf66506e3af95edccef746` |
| `na-64c11636389e2557.zip` | 320 | 3,404,038 | 1 | `64c11636389e2557bfdfd32d3c10b0ecb6d9a9224252664122a4b281209110ae` |
| `ph-6ec6ca961a431507.zip` | 89 | 1,554,278 | 1 | `6ec6ca961a431507d21ffb2b9227b25da1b36f53f73b2fa3ff2cea698f2fe388` |
| `pl_a-8197a5f4f4166a5c.zip` | 1,068 | 17,307,326 | 1 | `8197a5f4f4166a5cf5c8fe1f03b748d8cbcedd86266d05ea5cff1cb9ca5d8942` |
| `pl_b-9b70907e4c47d1e9.zip` | 51 | 440,806 | 1 | `9b70907e4c47d1e9f24b8709d6f2a2043c61f4929084e43fd6c576d17819da95` |
| `pl_c-966a8b0b9103b4f7.zip` | 733 | 8,093,325 | 1 | `966a8b0b9103b4f75935b0c883408d21690c625a68d68d471135cfe93742fc87` |
| `poznan-06b7233f5c6a56b1.zip` | 1 | 31,587 | 1 | `06b7233f5c6a56b17681f90c377d3594ca59642b6bd5042a93005a3cfd84bd0b` |
| `retried-31f7c89c61e4c582.zip` | 4 | 204,392 | 1 | `31f7c89c61e4c5827a7e47346d8f99abd4953217c4f5aae88b1185f601f21789` |
| `review-4c4b92e062dc2481.zip` | 1,381 | 1,005,151 | 1 | `4c4b92e062dc248106aaabd609a37124c8ec00fd87a8823fb5e2cbdc82daa09f` |
| `websites-733eac7fd7293e9c.zip` | 7 | 184,902 | 1 | `733eac7fd7293e9c09a098d96ae40223cf28641f84c6121d650ca44078efcd0f` |
| `wikidata-25f4b0fb3573de5a.zip` | 167 | 251,492 | 1 | `25f4b0fb3573de5a7906d7f319a0eece1f84ab011aa32daf512c38711cc81d75` |
| `world-e38818bf6bde0776.zip` | 3,242 | 22,687,838 | 1 | `e38818bf6bde0776197663dc41910d106a1ff0a266870c069118a455c3aa2f3f` |

## Online checkpoints

Each successful [scheduled job](https://github.com/Tokens4Humanity/babel/actions/workflows/refresh-parishes.yml) can publish multiple checkpoints. For an online checkpoint, remove the hyphens and colons from `checkedAt` and use the resulting timestamp to locate both `parishes/releases/<timestamp>.zip` and `parishes/releases/<timestamp>.json.gz`. The ZIP contains the new captures. Its matching JSON is the cumulative edition. A manual baseline uses the dated collection archives above. The mutable object `parishes/current.json.gz` supplies the live edition.

To check a correction, include the jurisdiction key, parish ID, exact directory URL, observation date, disputed reading and the source’s own wording for the role. Avoid posting private contact information.
