# Cost-effectiveness and budget impact

Works out whether a treatment is worth its price, which inputs matter most, and what it would cost a payer.

- **Markov model:** three states (stable, worse, dead), your own yearly chances, a half-cycle correction and discounting.
- **Results:** cost, QALYs, life years and the cost per extra QALY, with a verdict at your willingness to pay and the drug price that would break even.
- **What moves the answer:** a tornado chart of one input at a time, measured by net benefit.
- **How sure can you be:** many runs with inputs drawn from ranges, shown as a cost-effectiveness plane and an acceptability curve.
- **Payer view:** eligible patients, uptake over five years, and the extra yearly cost.

Everything runs in the browser. There is no server, no key and no network access. **Every input you see first is made up.** The currency setting changes the symbol only; it does not convert.

## Checks

The tests compare the cohort with numpy's matrix powers, the costs and QALYs with a separate run and with a 200,000-patient simulation, the break-even price with a separate search, and the random draws with scipy.

## Limits

Proof of concept, not validated. Three states only, no treatment switching, no adverse-event states, no time-varying chances or age effects, no survival-curve fitting, no half-cycle alternatives, and no societal costs. A real submission needs clinical data, published costs and utilities, validation and a written report.

## Change it

    python3 build.py                 # joins src/ into index.html
    node --test "tests/*.mjs"        # runs the checks
    python3 tests/make_reference.py  # rebuilds the reference numbers (needs numpy and scipy)

GitHub Pages serves `index.html` from the main branch.
