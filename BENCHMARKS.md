# Performance Benchmarks

This project includes microbenchmarks that compare `neo.validate` with validator.js.

Results change with the CPU, Node.js version, package versions, and input data. Run `lpm run bench` on your own hardware for local measurements.

## Recorded local reference run

> Recorded on macOS (`Apple M5 Pro`) with Node.js `v24.22.1`, Vitest `v3.2.7`,
> and `validator@13.15.35` (`lpm run bench`, single worker), running baseline
> commit `829d476` and the current optimized build back-to-back on the inputs
> and mapped options in `test/benchmarks/comparison.bench.ts`.

| Benchmark | Baseline `829d476` (±RME) | Current `neo.validate` (±RME) | `validator@13.15.35` (±RME) | vs Baseline | vs `validator.js` |
|---|---:|---:|---:|---:|---:|
| `isEmail` (valid) | 3,708,373 ops/s (±0.08%) | **6,633,211 ops/s** (±0.62%) | 1,244,116 ops/s (±0.15%) | 1.79× | 5.33× |
| `isEmail` (invalid) | 6,025,974 ops/s (±0.05%) | **8,570,059 ops/s** (±0.05%) | 1,937,110 ops/s (±0.16%) | 1.42× | 4.42× |
| `isEmail` (repeated policy) | 1,743,130 ops/s (±0.11%) | **2,516,262 ops/s** (±0.17%) | — | 1.44× | — |
| `createEmailValidator` (compiled) | 3,771,140 ops/s (±0.11%) | **6,567,091 ops/s** (±0.05%) | — | 1.74× | — |
| `isURL` (valid) | 2,918,801 ops/s (±0.14%) | **4,913,102 ops/s** (±0.11%) | 1,282,505 ops/s (±0.13%) | 1.68× | 3.83× |
| `isURL` (invalid) | 21,481,178 ops/s (±0.06%) | **23,516,367 ops/s** (±0.05%) | 13,907,020 ops/s (±0.06%) | 1.09× | 1.69× |
| `isURL` (repeated policy) | 1,174,073 ops/s (±0.19%) | **1,461,393 ops/s** (±0.14%) | — | 1.24× | — |
| `createURLValidator` (compiled) | 2,933,721 ops/s (±0.22%) | **4,775,197 ops/s** (±0.15%) | — | 1.63× | — |
| `isNumeric` | 10,828,293 ops/s (±0.39%) | **31,568,422 ops/s** (±0.06%) | 6,111,059 ops/s (±0.08%) | 2.92× | 5.17× |
| `isInt` | 8,835,709 ops/s (±0.13%) | **31,985,722 ops/s** (±0.05%) | 11,961,505 ops/s (±0.05%) | 3.62× | 2.67× |
| `isFloat` | 7,004,911 ops/s (±0.35%) | **28,189,784 ops/s** (±0.04%) | 3,958,219 ops/s (±0.18%) | 4.02× | 7.12× |
| `isAlpha` | 31,310,910 ops/s (±0.05%) | 28,686,384 ops/s (±0.05%) | 13,906,064 ops/s (±0.05%) | 0.92× | 2.06× |
| `isAlphanumeric` | 29,027,248 ops/s (±0.05%) | 28,243,329 ops/s (±0.05%) | 13,965,853 ops/s (±0.05%) | 0.97× | 2.02× |
| `isIP` (IPv4) | 32,956,024 ops/s (±0.05%) | 30,155,362 ops/s (±0.05%) | 12,702,863 ops/s (±0.05%) | 0.92× | 2.37× |
| `isIP` (IPv6) | 6,047,381 ops/s (±0.14%) | **18,485,797 ops/s** (±0.05%) | 6,456,360 ops/s (±0.05%) | 3.06× | 2.86× |
| `isUUID` | 16,902,316 ops/s (±0.05%) | **18,735,363 ops/s** (±0.05%) | 10,670,733 ops/s (±0.06%) | 1.11× | 1.76× |
| `isUUID` (v4) | 17,736,433 ops/s (±0.05%) | **18,128,555 ops/s** (±0.06%) | 10,592,285 ops/s (±0.05%) | 1.02× | 1.71× |
| `isCreditCard` | 5,922,307 ops/s (±1.40%) | **16,844,815 ops/s** (±0.05%) | 4,649,355 ops/s (±0.15%) | 2.84× | 3.62× |
| `isJSON` | 6,968,671 ops/s (±0.07%) | **7,638,166 ops/s** (±0.05%) | 4,982,449 ops/s (±0.12%) | 1.10× | 1.53× |
| `isBase64` | 14,173,923 ops/s (±0.16%) | **26,641,850 ops/s** (±0.05%) | 9,640,147 ops/s (±0.06%) | 1.88× | 2.76× |
| `isBase64` (1024 chars) | 1,715,740 ops/s (±0.12%) | **1,785,475 ops/s** (±0.04%) | 1,589,464 ops/s (±0.05%) | 1.04× | 1.12× |
| `escape` | 4,065,223 ops/s (±0.70%) | **6,331,087 ops/s** (±0.78%) | 2,426,917 ops/s (±0.24%) | 1.56× | 2.61× |
| `escape` (1020 clean chars) | 12,570,357 ops/s (±0.03%) | **16,144,441 ops/s** (±0.03%) | 2,663,128 ops/s (±0.30%) | 1.28× | 6.06× |
| `escape` (1019 sparse chars) | 6,136,708 ops/s (±0.25%) | **10,612,569 ops/s** (±0.31%) | 2,311,733 ops/s (±0.44%) | 1.73× | 4.59× |
| `normalizeEmail` | 1,963,339 ops/s (±0.34%) | **4,156,501 ops/s** (±0.04%) | 2,667,755 ops/s (±0.23%) | 2.12× | 1.56× |
| 100 `isEmail` validations | 39,499 ops/s (±0.16%) | **76,049 ops/s** (±0.19%) | 12,702 ops/s (±0.25%) | 1.93× | 5.99× |
| 100 `isURL` validations | 30,289 ops/s (±0.18%) | **50,651 ops/s** (±0.16%) | 12,755 ops/s (±0.21%) | 1.67× | 3.97× |
| 100 `isNumeric` validations | 122,561 ops/s (±0.12%) | **551,273 ops/s** (±0.04%) | 70,710 ops/s (±0.21%) | 4.50× | 7.80× |
| Bounded `isLength` (100k chars) | 11,627,732 ops/s (±3.14%) | **16,248,264 ops/s** (±0.06%) | — | 1.40× | — |
| Oversized `isEmail` (100k chars) | 40,337,597 ops/s (±0.06%) | 39,197,041 ops/s (±0.06%) | — | 0.97× | — |
| Oversized `isURL` (100k chars) | 39,867,720 ops/s (±0.06%) | 38,624,510 ops/s (±0.05%) | — | 0.97× | — |

### ESM bundle size (`lpm run build`, measured with Node `node:zlib` `gzipSync`)

| Entry | Baseline `829d476` | Current | Delta |
|---|---:|---:|---:|
| `dist/index.js` (raw / gzip / gzip-9) | 24,373 B / 8,243 B / 8,236 B | **23,509 B / 8,190 B / 8,182 B** | **-864 B raw / -54 B gz9** (within 8,192 B limit) |

## Run the benchmarks

Use the locked dependency versions:

```bash
lpm install --frozen-lockfile
lpm run bench
```

The benchmark command uses one worker. This setting reduces interference between benchmark groups.

Run benchmarks on an idle computer. Use the same computer and Node.js version for each comparison.

## Benchmark scope

The suite covers these operations:

- Email and URL validation
- Numeric and string validation
- IPv4, IPv6, UUID, and credit-card validation
- JSON and Base64 validation
- HTML escaping and email normalization
- Batches of 100 email, URL, and numeric validations
- Early rejection of oversized string, email, and URL input

The benchmark source is in `test/benchmarks/comparison.bench.ts`.

## Comparison rules

neo.validate is not a drop-in replacement for validator.js. The libraries use different option names, defaults, and supported formats.

Use only inputs for which both calls have the same expected result. Map all options before you compare the results.

Before you publish a performance claim, record this information:

- The Git commit
- The operating system and CPU
- The Node.js version
- The locked versions of both packages
- The full benchmark output and its error estimates
- The input set and the mapped options

Run the suite more than once. Do not publish a result when the runs show materially different rankings.

## Interpret the results

Microbenchmarks measure isolated function calls. They do not measure application throughput or latency.

A faster result can also indicate less validation work. Review the accepted and rejected inputs before you compare timing results.

Do not extrapolate one input to all inputs. Valid, invalid, short, long, ASCII, and Unicode inputs can use different code paths.

## Measure the package size

Build the package before you measure it:

```bash
lpm run build
wc -c dist/index.js dist/index.cjs dist/index.d.ts
node -e "const fs = require('node:fs'), { gzipSync } = require('node:zlib'); console.log(gzipSync(fs.readFileSync('dist/index.js'), { level: 9 }).byteLength)"
```

The release check enforces an 8 KiB limit for the gzipped ESM entry. This limit detects an unexpected size increase.

Tree-shaking results depend on the consumer bundler and its configuration. Measure a consumer bundle before you publish a tree-shaking claim.

## Release policy

Correctness checks take priority over benchmark results. Run the complete release check before you publish new results:

```bash
lpm run release:check
```

This command runs the type check, tests with coverage, build, package import check, bundle-size limit, and vulnerability audit.
