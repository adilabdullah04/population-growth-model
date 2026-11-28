/* =========================================================
   POPULATION GROWTH MODEL
   CALCULUS ENGINE
========================================================= */

'use strict';

const Calc = {

  // EXPONENTIAL GROWTH
  // dP/dt = rP
  // P(t) = P0 * e^(rt)

  exponential(t, p) {
    return p.P0 * Math.exp(p.r * t);
  },

  // LOGISTIC GROWTH
  // dP/dt = rP(1 - P/K)

  logistic(t, p) {
    return p.K / (
      1 + ((p.K - p.P0) / p.P0) *
      Math.exp(-p.r * t)
    );
  },

  population(model, t, p) {
    return model === 'exponential'
      ? Calc.exponential(t, p)
      : Calc.logistic(t, p);
  },

  // DERIVATIVES

  rateFromP(model, P, p) {
    return model === 'exponential'
      ? p.r * P
      : p.r * P * (1 - P / p.K);
  },

  rate(model, t, p) {
    return Calc.rateFromP(
      model,
      Calc.population(model, t, p),
      p
    );
  },

  numericalDerivative(f, t, h = 1e-4) {
    return (f(t + h) - f(t - h)) / (2 * h);
  },

  // INTEGRATION: TRAPEZOID RULE

  trapezoid(f, a, b, n) {
    const h = (b - a) / n;
    let sum = 0.5 * (f(a) + f(b));

    for (let i = 1; i < n; i++) {
      sum += f(a + i * h);
    }

    return sum * h;
  },

  // SIMPSON'S RULE

  simpson(f, a, b, n) {
    if (n % 2 !== 0) n += 1;

    const h = (b - a) / n;
    let sum = f(a) + f(b);

    for (let i = 1; i < n; i++) {
      sum += f(a + i * h) *
        (i % 2 === 1 ? 4 : 2);
    }

    return (sum * h) / 3;
  },

  // EULER'S METHOD

  euler(model, p, T, n) {
    const h = T / n;
    let P = p.P0;

    const ts = [0];
    const Ps = [P];

    for (let i = 0; i < n; i++) {
      P += h * Calc.rateFromP(model, P, p);

      ts.push((i + 1) * h);
      Ps.push(P);
    }

    return { ts, Ps, final: P };
  },

  // RUNGE-KUTTA METHOD

  rk4(model, p, T, n) {
    const h = T / n;
    const f = P => Calc.rateFromP(model, P, p);

    let P = p.P0;

    for (let i = 0; i < n; i++) {
      const k1 = f(P);
      const k2 = f(P + 0.5 * h * k1);
      const k3 = f(P + 0.5 * h * k2);
      const k4 = f(P + h * k3);

      P += (h / 6) *
        (k1 + 2 * k2 + 2 * k3 + k4);
    }

    return { final: P };
  },

  // ADDITIONAL CALCULATIONS

  doublingTime(r) {
    return r > 0 ? Math.LN2 / r : Infinity;
  },

  timeToReach(target, p) {
    return p.r > 0 && target > p.P0
      ? Math.log(target / p.P0) / p.r
      : null;
  },

  inflectionTime(p) {
    return p.r > 0 && p.P0 < p.K / 2
      ? Math.log((p.K - p.P0) / p.P0) / p.r
      : null;
  },

  logisticTimeToFraction(frac, p) {
    if (!(p.r > 0) || !(p.P0 < frac * p.K)) {
      return null;
    }

    const B = (p.K - p.P0) / p.P0;

    return Math.log(B * frac / (1 - frac)) / p.r;
  },

  maxLogisticRate(p) {
    return (p.r * p.K) / 4;
  }
};

// Node.js compatibility

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Calc };
}

// NUMBER FORMATTING

const nf0 = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0
});

const nf2 = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const nf3 = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3
});

function fmtPop(x) {
  if (!isFinite(x)) return '∞';

  if (Math.abs(x) >= 1e12) {
    return x.toExponential(3);
  }

  return nf0.format(x);
}

function fmt2(x) {
  return isFinite(x)
    ? (Math.abs(x) >= 1e12 ? x.toExponential(3) : nf2.format(x))
    : '∞';
}

function fmt3(x) {
  return isFinite(x)
    ? (Math.abs(x) >= 1e12 ? x.toExponential(3) : nf3.format(x))
    : '∞';
}
/* =========================================================
   PART 2 – APPLICATION SETUP AND CHARTS
========================================================= */

function initApp() {

  const $ = id => document.getElementById(id);

  const hasChart = typeof Chart !== 'undefined';

  // Chart colours
  const COL = {
    exp: '#f59e0b',
    log: '#38bdf8',
    cap: '#ef4444',
    euler: '#a3b3cf',
    tan: '#34d399'
  };

  const SAMPLES = 200;

  if (!hasChart) {
    $('cdnWarning').hidden = false;
  } else {
    Chart.defaults.color = '#93a4c3';
    Chart.defaults.font.family =
      "'Inter', system-ui, sans-serif";
  }

  /* CHART CREATION */

  function makeChart(canvasId, xTitle, yTitle, mini = false) {

    if (!hasChart) return null;

    return new Chart($(canvasId), {

      type: 'line',

      data: {
        datasets: []
      },

      options: {

        responsive: true,
        maintainAspectRatio: false,
        parsing: false,

        animation: {
          duration: 350
        },

        interaction: {
          mode: 'nearest',
          axis: 'x',
          intersect: false
        },

        plugins: {

          legend: {
            display: !mini,

            labels: {
              usePointStyle: true,
              boxWidth: 8,
              filter: it => it.text
            }
          },

          tooltip: {

            backgroundColor: 'rgba(6,13,31,.95)',
            borderColor: 'rgba(96,165,250,.3)',
            borderWidth: 1,

            callbacks: {

              title: items =>
                items[0]
                  ? `x = ${(+items[0].parsed.x).toFixed(2)}`
                  : '',

              label: c =>
                `${c.dataset.label}: ${fmt2(c.parsed.y)}`
            }
          }
        },

        scales: {

          x: {
            type: 'linear',
            display: !mini,

            title: {
              display: !mini,
              text: xTitle
            },

            grid: {
              color: 'rgba(148,163,184,.1)'
            }
          },

          y: {

            display: !mini,

            title: {
              display: !mini,
              text: yTitle
            },

            grid: {
              color: 'rgba(148,163,184,.1)'
            },

            ticks: {

              callback: v =>
                Math.abs(v) >= 1e6
                  ? (v / 1e6).toFixed(1) + 'M'
                  : Math.abs(v) >= 1e4
                    ? (v / 1e3).toFixed(0) + 'k'
                    : v
            }
          }
        }
      }
    });
  }

  // DATASET BUILDERS

  const line = (label, pts, color, extra = {}) => ({

    label,
    data: pts,
    borderColor: color,
    backgroundColor: color + '33',
    borderWidth: 2.5,
    pointRadius: 0,
    tension: 0.2,

    ...extra
  });

  const dashed = (label, pts, color) =>
    line(label, pts, color, {
      borderDash: [7, 6],
      borderWidth: 2
    });

  const marker = (label, pt, color) =>
    line(label, [pt], color, {

      showLine: false,
      pointRadius: 6,
      pointHoverRadius: 7,
      pointBackgroundColor: color
    });

  // ALL CHARTS

  const charts = {

    pop: makeChart(
      'popChart',
      'Time t (years)',
      'Population P(t)'
    ),

    rate: makeChart(
      'rateChart',
      'Time t (years)',
      'Growth rate dP/dt (people / year)'
    ),

    integral: makeChart(
      'integralChart',
      'Time t (years)',
      'dP/dt'
    ),

    comp: makeChart(
      'compChart',
      'Time t (years)',
      'Population P(t)'
    ),

    phase: makeChart(
      'phaseChart',
      'Population P',
      'Growth rate dP/dt'
    ),

    cas: makeChart(
      'caseChart',
      'Time t (years)',
      'Population P(t)'
    ),

    hero: makeChart(
      'heroChart',
      '',
      '',
      true
    )
  };

  // SAMPLE FUNCTION

  function sample(f, T, n = SAMPLES) {

    const pts = [];

    for (let i = 0; i <= n; i++) {

      const t = (T * i) / n;

      pts.push({
        x: t,
        y: f(t)
      });
    }

    return pts;
  }

  // UPDATE CHART DATA

  function setData(chart, datasets) {

    if (!chart) return;

    chart.data.datasets = datasets;

    chart.update();
  }

  /* READ INPUT VALUES */

  function readInputs() {

    const msgs = [];

    const P0 = parseFloat($('p0').value);
    const ratePct = parseFloat($('rate').value);
    const T = parseFloat($('years').value);
    const K = parseFloat($('capacity').value);

    let valid = true;

    if (!(P0 > 0)) {
      msgs.push('Initial population P₀ must be greater than 0.');
      valid = false;
    }

    if (!(ratePct >= 0 && ratePct <= 100)) {
      msgs.push('Growth rate must be between 0 % and 100 %.');
      valid = false;
    }

    if (!(T > 0 && T <= 200)) {
      msgs.push('Time period must be between 0 and 200 years.');
      valid = false;
    }

    if (!(K > 0)) {
      msgs.push('Carrying capacity K must be greater than 0.');
      valid = false;
    }

    if (valid && K <= P0) {
      msgs.push(
        'Note: K ≤ P₀, so the logistic population will decline toward K (or stay constant if K = P₀).'
      );
    }

    const tFrac = parseFloat($('tSlider').value) / 1000;

    return {

      valid,
      msgs,

      p: {
        P0,
        r: ratePct / 100,
        K
      },

      T,

      model: $('mLog').checked
        ? 'logistic'
        : 'exponential',

      overlay: $('overlayBoth').checked,
      euler: $('showEuler').checked,

      tStar: T * tFrac
    };
  }

  function setText(el, text) {

    if (el.textContent !== text) {

      el.textContent = text;

      el.classList.remove('flash');

      void el.offsetWidth;

      el.classList.add('flash');
    }
  }

  const modelName = m =>
    m === 'exponential'
      ? 'Exponential'
      : 'Logistic';

  /* =====================================================
     INTEGRATION STEP-BY-STEP TABLE
  ===================================================== */

  function integralTable(model, p, T, n) {

    const h = T / n;
    let rows = '';
    let sum = 0;

    for (let i = 0; i < n; i++) {

      const x0 = i * h;
      const x1 = (i + 1) * h;

      const f0 = Calc.rate(model, x0, p);
      const f1 = Calc.rate(model, x1, p);

      const area = (h * (f0 + f1)) / 2;

      sum += area;

      rows += `
        <tr>
          <td>${i + 1}</td>
          <td>[${x0.toFixed(2)}, ${x1.toFixed(2)}]</td>
          <td>${fmt3(f0)}</td>
          <td>${fmt3(f1)}</td>
          <td>${fmt3(area)}</td>
        </tr>`;
    }

    const exact =
      Calc.population(model, T, p) -
      Calc.population(model, 0, p);

    const simp = Calc.simpson(
      x => Calc.rate(model, x, p),
      0, T, 1000
    );

    const err = exact !== 0
      ? (Math.abs(sum - exact) / Math.abs(exact)) * 100
      : 0;

    const html = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Interval</th>
              <th>P'(x0)</th>
              <th>P'(x1)</th>
              <th>Area</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
          <tfoot>
            <tr>
              <td colspan="4">Total Area</td>
              <td>${fmt3(sum)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="result-grid">
        <div>
          <span>Trapezoid Result</span>
          <b>${fmt2(sum)}</b>
        </div>
        <div>
          <span>Simpson Result</span>
          <b>${fmt2(simp)}</b>
        </div>
        <div>
          <span>Exact Population Change</span>
          <b>${fmt2(exact)}</b>
        </div>
        <div>
          <span>Percentage Error</span>
          <b>${err.toFixed(4)}%</b>
        </div>
      </div>

      <p class="muted">
        The Fundamental Theorem of Calculus shows
        that integrating the population growth rate
        gives the total population change.
      </p>
    `;

    return { html, sum, exact, simp, h };
  }

  /* =====================================================
     MAIN SIMULATOR UPDATE FUNCTION
  ===================================================== */

  function update() {

    const s = readInputs();

    $('inputMsg').innerHTML =
      s.msgs.map(m => `<p>${m}</p>`).join('');

    $('inputMsg').classList.toggle('error', !s.valid);

    if (!s.valid) return;

    const { p, T, model, tStar } = s;

    const P = t => Calc.population(model, t, p);
    const Pe = t => Calc.exponential(t, p);
    const Pl = t => Calc.logistic(t, p);

    const Re = t => Calc.rate('exponential', t, p);
    const Rl = t => Calc.rate('logistic', t, p);

    /* DASHBOARD STATISTICS */

    const Pend = P(T);
    const inc = Pend - p.P0;

    setText($('dInitial'), fmtPop(p.P0));
    setText($('dInitialSub'), 'at t = 0');

    setText($('dPredicted'), fmtPop(Pend));

    setText(
      $('dPredictedSub'),
      `${modelName(model)} model, t = ${T} yr`
    );

    setText(
      $('dIncrease'),
      (inc >= 0 ? '+' : '') + fmtPop(inc)
    );

    setText(
      $('dIncreaseSub'),
      `${((inc / p.P0) * 100).toFixed(1)} % change`
    );

    const rT = Calc.rate(model, T, p);

    setText($('dRate'), fmt2(rT));

    setText(
      $('dRateSub'),
      `people / year at t = ${T}`
    );

    setText($('dCapacity'), fmtPop(p.K));

    setText(
      $('dCapacitySub'),
      `${((Pend / p.K) * 100).toFixed(1)} % of K reached`
    );

    const pe = Pe(T);
    const pl = Pl(T);

    setText(
      $('dCompare'),
      pl > 0 ? `${(pe / pl).toFixed(2)}×` : '—'
    );

    setText(
      $('dCompareSub'),
      `Exp ${fmtPop(pe)} vs Log ${fmtPop(pl)}`
    );

    /* POPULATION CHART */

    const showE =
      s.overlay || model === 'exponential';

    const showL =
      s.overlay || model === 'logistic';

    const sets = [];

    if (showE) {
      sets.push(
        line(
          'Exponential Growth',
          sample(Pe, T),
          COL.exp
        )
      );
    }

    if (showL) {
      sets.push(
        line(
          'Logistic Growth',
          sample(Pl, T),
          COL.log
        )
      );

      sets.push(
        dashed(
          'Carrying Capacity',
          [
            { x: 0, y: p.K },
            { x: T, y: p.K }
          ],
          COL.cap
        )
      );
    }

    /* EULER'S METHOD */

    if (s.euler) {

      const n = Math.max(1, Math.round(T));

      const e = Calc.euler(model, p, T, n);

      sets.push(
        dashed(
          'Euler Approximation',
          e.ts.map((t, i) => ({
            x: t,
            y: e.Ps[i]
          })),
          COL.euler
        )
      );
    }

    /* TANGENT LINE */

    const Pt = P(tStar);
    const slope = Calc.rate(model, tStar, p);

    const d = T * 0.12;

    const xa = Math.max(0, tStar - d);
    const xb = Math.min(T, tStar + d);

    sets.push(
      line(
        `Tangent at t = ${tStar.toFixed(1)}`,
        [
          {
            x: xa,
            y: Pt + slope * (xa - tStar)
          },
          {
            x: xb,
            y: Pt + slope * (xb - tStar)
          }
        ],
        COL.tan
      )
    );

    sets.push(
      marker(
        'Current Population',
        { x: tStar, y: Pt },
        COL.tan
      )
    );

    setData(charts.pop, sets);

    /* GROWTH RATE CHART */

    const rs = [];

    if (showE) {
      rs.push(
        line(
          'Exponential Growth Rate',
          sample(Re, T),
          COL.exp
        )
      );
    }

    if (showL) {
      rs.push(
        line(
          'Logistic Growth Rate',
          sample(Rl, T),
          COL.log
        )
      );
    }

    rs.push(
      marker(
        'Rate at Selected Time',
        {
          x: tStar,
          y: Calc.rate(model, tStar, p)
        },
        COL.tan
      )
    );

    setData(charts.rate, rs);

    /* DERIVATIVE EXPLORER */

    const analytic = Calc.rate(model, tStar, p);

    const numeric =
      Calc.numericalDerivative(P, tStar);

    setText($('tLabel'), tStar.toFixed(2));
    setText($('dPt'), fmt2(Pt));

    setText(
      $('dAnalytic'),
      fmt3(analytic)
    );

    setText(
      $('dNumeric'),
      fmt3(numeric)
    );

    setText(
      $('dError'),
      Math.abs(analytic - numeric).toExponential(2)
    );

    $('dFormula').textContent =
      model === 'exponential'
        ? `dP/dt = rP = ${fmt3(analytic)} people/year`
        : `dP/dt = rP(1-P/K) = ${fmt3(analytic)} people/year`;

    /* INTEGRAL EXPLORER */

    const n = parseInt($('nSteps').value, 10);

    const it = integralTable(model, p, T, n);

    $('integralOut').innerHTML = it.html;

    const f = x => Calc.rate(model, x, p);

    const nodes = [];

    for (let i = 0; i <= n; i++) {
      const x = (T * i) / n;

      nodes.push({
        x,
        y: f(x)
      });
    }

    setData(charts.integral, [

      line(
        'Population Growth Rate',
        sample(f, T),
        model === 'exponential'
          ? COL.exp
          : COL.log,
        { fill: 'origin' }
      ),

      line(
        'Trapezoid Nodes',
        nodes,
        '#ffffff',
        {
          showLine: false,
          pointRadius: 4
        }
      )
    ]);

    /* NUMERICAL ODE SOLVERS */

    const exact = P(T);
    let odeRows = '';

    [1, 0.5, 0.1, 0.01].forEach(h => {

      const steps =
        Math.max(1, Math.round(T / h));

      const eu =
        Calc.euler(model, p, T, steps).final;

      const rk =
        Calc.rk4(model, p, T, steps).final;

      odeRows += `
        <tr>
          <td>${(T / steps).toFixed(3)}</td>
          <td>${steps}</td>
          <td>${fmt2(eu)}</td>
          <td>${Math.abs(eu - exact).toExponential(2)}</td>
          <td>${fmt2(rk)}</td>
          <td>${Math.abs(rk - exact).toExponential(2)}</td>
        </tr>
      `;
    });

    $('odeTable').innerHTML = odeRows;

    $('odeNote').textContent =
      `Exact population P(${T}) = ${fmt2(exact)}.`;

    /* MODEL COMPARISON */

    setData(charts.comp, [

      line(
        'Exponential',
        sample(Pe, T),
        COL.exp
      ),

      line(
        'Logistic',
        sample(Pl, T),
        COL.log
      ),

      dashed(
        'Carrying Capacity',
        [
          { x: 0, y: p.K },
          { x: T, y: p.K }
        ],
        COL.cap
      )
    ]);

    /* PHASE DIAGRAM */

    const Pmax =
      1.25 * Math.max(p.K, p.P0);

    const phasePts = g => {

      const a = [];

      for (let i = 0; i <= 100; i++) {

        const x = (Pmax * i) / 100;

        a.push({
          x,
          y: g(x)
        });
      }

      return a;
    };

    setData(charts.phase, [

      line(
        'Exponential rP',
        phasePts(
          x => Calc.rateFromP('exponential', x, p)
        ),
        COL.exp
      ),

      line(
        'Logistic rP(1-P/K)',
        phasePts(
          x => Calc.rateFromP('logistic', x, p)
        ),
        COL.log
      ),

      marker(
        'Maximum Logistic Rate',
        {
          x: p.K / 2,
          y: Calc.maxLogisticRate(p)
        },
        COL.tan
      )
    ]);

    /* COMPARISON TABLE */

    let rowsC = '';

    for (let i = 0; i <= 5; i++) {

      const t = (T * i) / 5;

      const a = Pe(t);
      const b = Pl(t);

      rowsC += `
        <tr>
          <td>${t.toFixed(1)}</td>
          <td>${fmtPop(a)}</td>
          <td>${fmtPop(b)}</td>
          <td>${fmtPop(a - b)}</td>
          <td>${fmt2(Re(t))}</td>
          <td>${fmt2(Rl(t))}</td>
        </tr>
      `;
    }

    $('compTable').innerHTML = rowsC;

    /* MATHEMATICAL INSIGHTS */

    const tK = Calc.timeToReach(p.K, p);
    const infl = Calc.inflectionTime(p);

    const t90 =
      Calc.logisticTimeToFraction(0.9, p);

    const items = [];

    items.push(
      `Exponential doubling time:
      <b>${fmt2(Calc.doublingTime(p.r))} years</b>`
    );

    if (tK !== null) {
      items.push(
        `Exponential population reaches carrying
        capacity after <b>${fmt2(tK)} years</b>.`
      );
    }

    if (infl !== null) {
      items.push(
        `Logistic inflection point occurs after
        <b>${fmt2(infl)} years</b>.`
      );
    }

    if (t90 !== null) {
      items.push(
        `Logistic population reaches 90% of
        carrying capacity after
        <b>${fmt2(t90)} years</b>.`
      );
    }

    $('compInsights').innerHTML =
      items.map(i => `<li>${i}</li>`).join('');

  } // END OF UPDATE FUNCTION

  /* =====================================================
     REAL-WORLD CASE STUDY
  ===================================================== */

  const CASE = {
    P0: 100000,
    r: 0.03,
    K: 250000,
    T: 50
  };

  function buildCaseStudy() {

    const p = CASE;
    let rows = '';

    for (let t = 0; t <= p.T; t += 5) {

      const a = Calc.exponential(t, p);
      const b = Calc.logistic(t, p);

      rows += `
        <tr>
          <td>${t}</td>
          <td>${fmtPop(a)}</td>
          <td>${fmtPop(b)}</td>
          <td>${fmtPop(a - b)}</td>
          <td>${fmtPop(Calc.rate('exponential', t, p))}</td>
          <td>${fmtPop(Calc.rate('logistic', t, p))}</td>
        </tr>
      `;
    }

    $('caseTable').innerHTML = rows;

    const ea = Calc.exponential(p.T, p);
    const la = Calc.logistic(p.T, p);

    const tK = Calc.timeToReach(p.K, p);
    const infl = Calc.inflectionTime(p);

    $('caseInsights').innerHTML = `
      <li>
        After ${p.T} years, exponential model predicts
        <b>${fmtPop(ea)}</b> people.
      </li>

      <li>
        Logistic model predicts
        <b>${fmtPop(la)}</b> people.
      </li>

      <li>
        Exponential growth reaches carrying capacity
        after <b>${fmt2(tK)} years</b>.
      </li>

      <li>
        Logistic growth is fastest at
        <b>${fmt2(infl)} years</b>.
      </li>
    `;

    if (charts.cas) {

      setData(charts.cas, [

        line(
          'Exponential',
          sample(t => Calc.exponential(t, p), p.T),
          COL.exp
        ),

        line(
          'Logistic',
          sample(t => Calc.logistic(t, p), p.T),
          COL.log
        ),

        dashed(
          'Carrying Capacity',
          [
            { x: 0, y: p.K },
            { x: p.T, y: p.K }
          ],
          COL.cap
        )

      ]);
    }

    if (charts.hero) {

      setData(charts.hero, [

        line(
          'Exponential',
          sample(t => Calc.exponential(t, p), p.T, 80),
          COL.exp
        ),

        line(
          'Logistic',
          sample(t => Calc.logistic(t, p), p.T, 80),
          COL.log
        ),

        dashed(
          '',
          [
            { x: 0, y: p.K },
            { x: p.T, y: p.K }
          ],
          COL.cap
        )

      ]);
    }
  }

  /* =====================================================
     WORKED CALCULUS EXAMPLES
  ===================================================== */

  function buildExamples() {

    // Example 1: Exponential derivative

    const a = {
      P0: 1000,
      r: 0.05,
      K: 10000
    };

    const P1 = Calc.exponential(10, a);

    $('ex1P').textContent = fmt2(P1);

    $('ex1dP').textContent =
      fmt2(a.r * P1);

    $('ex1Num').textContent =
      fmt2(
        Calc.numericalDerivative(
          t => Calc.exponential(t, a),
          10
        )
      );

    // Example 2: Logistic derivative

    const P2 = Calc.logistic(20, a);

    $('ex2P').textContent = fmt2(P2);

    $('ex2dP').textContent =
      fmt2(a.r * P2 * (1 - P2 / a.K));

    $('ex2Num').textContent =
      fmt2(
        Calc.numericalDerivative(
          t => Calc.logistic(t, a),
          20
        )
      );

    // Example 3: Integration

    $('exIntegral').innerHTML =
      integralTable('exponential', a, 10, 5).html;
  }

  /* =====================================================
     SIMULATOR CONTROLS
  ===================================================== */

  const defaults = {
    p0: 100000,
    rate: 3,
    years: 50,
    capacity: 250000
  };

  function setInputs(v) {

    $('p0').value = v.p0;
    $('rate').value = v.rate;
    $('years').value = v.years;
    $('capacity').value = v.capacity;

    update();
  }

  // Input event listeners

  [
    'p0',
    'rate',
    'years',
    'capacity',
    'mExp',
    'mLog',
    'overlayBoth',
    'showEuler',
    'tSlider',
    'nSteps'
  ].forEach(id => {

    $(id).addEventListener('input', update);
    $(id).addEventListener('change', update);

  });

  // Preset buttons

  $('presetCity').addEventListener('click', () => {

    setInputs(defaults);

  });

  $('presetFast').addEventListener('click', () => {

    setInputs({
      p0: 1000,
      rate: 15,
      years: 60,
      capacity: 100000
    });

  });

  $('presetHabitat').addEventListener('click', () => {

    setInputs({
      p0: 50,
      rate: 25,
      years: 40,
      capacity: 2000
    });

  });

  // Reset button

  $('resetBtn').addEventListener('click', () => {

    $('mExp').checked = true;
    $('overlayBoth').checked = true;
    $('showEuler').checked = false;

    $('tSlider').value = 500;
    $('nSteps').value = 5;

    setInputs(defaults);

  });

  // Load case study button

  $('loadCase').addEventListener('click', () => {

    setInputs(defaults);

    $('simulator').scrollIntoView({
      behavior: 'smooth'
    });

  });

  /* =====================================================
     NAVIGATION
  ===================================================== */

  const body = document.body;

  $('menuBtn').addEventListener('click', () => {

    body.classList.toggle('nav-open');

  });

  document.querySelectorAll('.nav-link').forEach(a => {

    a.addEventListener('click', () => {

      body.classList.remove('nav-open');

    });

  });

  /* =====================================================
     SECTION OBSERVER
  ===================================================== */

  const links = [
    ...document.querySelectorAll('.nav-link')
  ];

  const sectionObserver = new IntersectionObserver(
    entries => {

      entries.forEach(en => {

        if (en.isIntersecting) {

          links.forEach(l => {

            l.classList.toggle(
              'active',
              l.getAttribute('href') === '#' + en.target.id
            );

          });

        }

      });

    },
    {
      rootMargin: '-35% 0px -60% 0px'
    }
  );

  document.querySelectorAll('main section[id]').forEach(sec => {

    sectionObserver.observe(sec);

  });

  /* =====================================================
     REVEAL ANIMATIONS
  ===================================================== */

  const revealObserver = new IntersectionObserver(
    entries => {

      entries.forEach(en => {

        if (en.isIntersecting) {

          en.target.classList.add('visible');

          revealObserver.unobserve(en.target);

        }

      });

    },
    {
      threshold: 0.08
    }
  );

  document.querySelectorAll('.reveal').forEach(el => {

    revealObserver.observe(el);

  });

  /* =====================================================
     START APPLICATION
  ===================================================== */

  buildCaseStudy();

  buildExamples();

  update();

} // END OF initApp()

// START APPLICATION IN BROWSER

if (typeof document !== 'undefined') {

  initApp();

}
