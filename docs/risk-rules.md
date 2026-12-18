# Risk Rules & Worked Examples

## Threshold Table

Bands are **lower-inclusive, upper-exclusive** `[a, b)` except where the brief specifies inclusive `No Travel` bounds:

| Condition | Low (0) | Moderate (1) | High (2) | Severe (3) | No Travel (4) |
|---|---|---|---|---|---|
| Wind (mph) | `< 25` | `25 – <35` | `35 – <45` | `45 – <55` | `>= 55` |
| Rain (in/hr) | `< 0.10` | `0.10 – <0.25` | `0.25 – <0.50` | `0.50 – <=1.00` | `> 1.00` |
| Snow (in/hr) | `< 0.5` | `0.5 – <1.0` | `1.0 – <2.0` | `2.0 – <=3.0` | `> 3.0` |

## Load Weight Rules (Strict `>`)

- `wind >= 55 mph` -> **No Travel** for any load.
- `45 <= wind < 55 mph` and `load > 30,000 lb` -> **No Travel**.
- `35 <= wind < 45 mph` and `load > 40,000 lb` -> raised to at least **Severe** (never lowers an already-higher condition like `rain > 1.00`).

## Worked Examples

1. **Boundary rain**: `rain = 0.25 in/hr`, `wind = 10 mph`, `snow = 0` -> `[0.25, 0.50)` puts rain at **High (2)**.
2. **Exact load cutoff**: `wind = 46 mph`, `load = 30,000 lb` -> `30,000 > 30,000` is false -> stays **Severe (3)**. At `30,001 lb` -> **No Travel (4)**.
3. **Combined merge**: `wind = 38 mph` (`45,000 lb` -> **Severe**) + `rain = 1.10 in/hr` (**No Travel**) -> overall checkpoint risk is **No Travel (4)**.
