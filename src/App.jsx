import React, { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, ReferenceArea,
} from "recharts";

// ---------- Fixed facts from your purchase ----------
const PP = 1_530_000;          // purchase price
const LOAN = 1_147_500;        // 75% loan
const BUYING_COSTS = 46_100 + 490.5 + 2_800; // BSD + valuation + buy legal = 49,390.50
const MAINT_INS = 361.66 + 134.29;           // monthly maintenance/sinking + insurance
const CPF_INITIAL = 91_000;    // CPF used at purchase
const CPF_MONTHLY = 3_680;     // CPF OA into the loan each month
const LOAN_RATE = 0.025;       // 2.5% p.a. fixed
const CPF_RATE = 0.025;        // OA accrued-interest rate
const TERM_MONTHS = 360;       // 30 years
const START = { y: 2025, m: 1 }; // Feb 2025 (0-indexed month 1)
const INCOME_MONTHLY = 4_200;  // income received each month
const INCOME_START = 3;        // first payment May 2025 = 3 months after START
const INCOME_MONTHS = 24;      // 2 years: May 2025 – Apr 2027
// Extra loans that paid part of the down payment, repaid by fixed monthly installments
const EXTRA_LOANS = [
  { principal: 134_200, rate: 0.026, payment: 2_000 },
  { principal: 100_000, rate: 0, payment: 4_000 },
];
const EXTRA_TOTAL = EXTRA_LOANS.reduce((sum, l) => sum + l.principal, 0); // 234,200

const rM = LOAN_RATE / 12;
const factor = Math.pow(1 + rM, TERM_MONTHS);
const MONTHLY_PAYMENT = (LOAN * rM * factor) / (factor - 1); // ~4,534

const sgdFmt = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD", maximumFractionDigits: 0 });
const sgd = (n) => (Number.isFinite(n) ? sgdFmt.format(n) : "—");

function ssdRate(t) {
  if (t <= 12) return 0.12;
  if (t <= 24) return 0.08;
  if (t <= 36) return 0.04;
  return 0;
}
function ssdBand(t) {
  if (t <= 12) return "Year 1 — within 12 months";
  if (t <= 24) return "Year 2 — 13–24 months";
  if (t <= 36) return "Year 3 — 25–36 months";
  return "After 3 years — SSD cleared";
}
function dateLabel(t) {
  const total = START.m + t;
  const y = START.y + Math.floor(total / 12);
  const m = total % 12;
  const names = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${names[m]} ${y}`;
}

// outstanding balance after t payments
function balance(t) {
  const f = Math.pow(1 + rM, t);
  return LOAN * f - MONTHLY_PAYMENT * ((f - 1) / rM);
}
function cumInterest(t) {
  const paid = MONTHLY_PAYMENT * t;
  const principalRepaid = LOAN - balance(t);
  return paid - principalRepaid;
}
// CPF refund = principal used + accrued interest, compounded monthly
function cpfRefund(t) {
  const f = Math.pow(1 + CPF_RATE / 12, t);
  const lump = CPF_INITIAL * f;
  const annuity = CPF_MONTHLY * ((f - 1) / (CPF_RATE / 12));
  const principal = CPF_INITIAL + CPF_MONTHLY * t;
  return { total: lump + annuity, principal, interest: lump + annuity - principal };
}
// Income received by month t, at face value — the same nominal treatment as the
// mortgage and holding costs it offsets in those months.
function income(t, months) {
  const n = Math.max(0, Math.min(t - INCOME_START + 1, months)); // payments received
  return { n, total: INCOME_MONTHLY * n };
}
// Extra loans after t installments (one per month held, like the mortgage).
// Interest accrues monthly; the last installment is only what is left.
function extraLoans(t) {
  let paid = 0, interest = 0, balance = 0;
  for (const { principal, rate, payment } of EXTRA_LOANS) {
    let bal = principal;
    for (let k = 0; k < t && bal > 0; k++) {
      const i = (bal * rate) / 12;
      const pay = Math.min(payment, bal + i);
      bal = bal + i - pay;
      paid += pay;
      interest += i;
    }
    balance += bal;
  }
  return { paid, interest, balance };
}
// Costs to recover after holding t months, plus the gross-up divisor
// (commission & SSD are charged on the sale price itself).
function costModel(t, taxMo, legalSell, commRate, incomeMonths) {
  const holding = (MAINT_INS + Number(taxMo || 0)) * t;
  const interest = cumInterest(t);
  const inc = income(t, incomeMonths);
  const extra = extraLoans(t); // only the interest is a cost; principal is repaid from the sale
  const numerator = PP + BUYING_COSTS + holding + interest + extra.interest + Number(legalSell || 0) - inc.total;
  const sr = ssdRate(t);
  const denom = 1 - commRate - sr;
  return { holding, interest, income: inc, extra, numerator, sr, denom };
}
// denom <= 0 means commission + SSD eat the whole price: no breakeven exists.
const grossUp = (numerator, denom) => (denom > 0 ? numerator / denom : NaN);

export default function App() {
  const [t, setT] = useState(37);
  const [commPct, setCommPct] = useState(2);
  const [legalSell, setLegalSell] = useState(3000);
  const [taxMo, setTaxMo] = useState(200);
  const [priceStr, setPriceStr] = useState("");
  const [targetPct, setTargetPct] = useState(5);
  const [returnMode, setReturnMode] = useState("compound"); // compound | simple
  const [extendRent, setExtendRent] = useState(false); // +12 months of income
  const incomeMonths = INCOME_MONTHS + (extendRent ? 12 : 0);

  const commRate = (commPct / 100) * 1.09; // + 9% GST

  const calc = useMemo(() => {
    const model = costModel(t, taxMo, legalSell, commRate, incomeMonths);
    return { ...model, breakeven: grossUp(model.numerator, model.denom), bal: balance(t), cpf: cpfRefund(t) };
  }, [t, taxMo, legalSell, commRate, incomeMonths]);

  const price = Number(priceStr.replace(/[,\s$]/g, ""));
  const hasPrice = Number.isFinite(price) && price > 0;
  const sale = useMemo(() => {
    if (!hasPrice) return null;
    const ssd = calc.sr * price;
    const selling = commRate * price + Number(legalSell || 0);
    const profit = price - PP - BUYING_COSTS - calc.holding - calc.interest - calc.extra.interest + calc.income.total - selling - ssd;
    const liquid = price - calc.bal - calc.extra.balance - selling - ssd - calc.cpf.total;
    return { ssd, selling, profit, liquid };
  }, [hasPrice, price, calc, commRate, legalSell]);

  // The same profit, traced as money in and out of your pocket (CPF counts as yours).
  const ledger = useMemo(() => {
    if (!sale) return null;
    const netRent = calc.income.total - calc.extra.paid;
    const ownCash = PP - LOAN + BUYING_COSTS - CPF_INITIAL - EXTRA_TOTAL;
    const mortgagePaid = MONTHLY_PAYMENT * t;
    const putIn = ownCash + CPF_INITIAL + mortgagePaid + calc.holding;
    const proceeds = price - calc.bal - calc.extra.balance - sale.selling - sale.ssd;
    return { netRent, ownCash, mortgagePaid, putIn, proceeds, profit: netRent - putIn + proceeds };
  }, [sale, calc, price, t]);

  const target = useMemo(() => {
    const equity = (PP - LOAN) + BUYING_COSTS - EXTRA_TOTAL; // upfront cash + CPF: down payment + buying costs − extra loans
    const years = t / 12;
    const r = Number(targetPct || 0) / 100;
    const grow = returnMode === "compound" ? Math.pow(1 + r, years) - 1 : r * years;
    const profitNeeded = equity * grow;
    const reqPrice = grossUp(calc.numerator + profitNeeded, calc.denom);
    return { equity, years, profitNeeded, reqPrice };
  }, [t, targetPct, returnMode, calc, commRate]);

  const chartData = useMemo(() => {
    const arr = [];
    for (let m = 1; m <= 60; m++) {
      const model = costModel(m, taxMo, legalSell, commRate, incomeMonths);
      const be = grossUp(model.numerator, model.denom);
      arr.push({ m, be: Number.isFinite(be) ? Math.round(be) : null });
    }
    return arr;
  }, [taxMo, legalSell, commRate, incomeMonths]);

  const gain = calc.breakeven - PP;
  const gainPct = (gain / PP) * 100;

  return (
    <div style={styles.wrap}>
      <div style={styles.card}>
        <header style={styles.header}>
          <div style={styles.kicker}>SINGAPORE PRIVATE CONDO · RESALE LEDGER</div>
          <h1 style={styles.h1}>Breakeven Calculator</h1>
          <p style={styles.sub}>
            The sale price at which your economic profit is exactly zero, for any chosen holding period.
            Purchased {sgd(PP)} · {sgd(LOAN)} loan @ 2.5% · financing from Feb 2025.
            Extra loans of $134,200 @ 2.6% and $100,000 @ 0% paid part of the down payment.
          </p>
        </header>

        {/* Controls */}
        <section style={styles.controls}>
          <div style={styles.sliderRow}>
            <div style={styles.sliderHead}>
              <span style={styles.label}>Sell after holding for</span>
              <span style={styles.bigMonth}>{t} months <em style={styles.dateEm}>· ~{dateLabel(t)}</em></span>
            </div>
            <input type="range" min={1} max={60} value={t}
              onChange={(e) => setT(Number(e.target.value))} style={styles.slider} />
            <div style={{ ...styles.ssdBadge, background: calc.sr === 0 ? "#1c5d4e" : "#7a1f2b" }}>
              {ssdBand(t)} → SSD {(calc.sr * 100).toFixed(0)}%
            </div>
          </div>

          <div style={styles.inputGrid}>
            <Field label="Agent commission %" value={commPct} onChange={setCommPct} suffix="% +GST" />
            <Field label="Sale legal fee" value={legalSell} onChange={setLegalSell} prefix="$" />
            <Field label="Property tax / month" value={taxMo} onChange={setTaxMo} prefix="$" />
          </div>
          <div style={styles.rentRow}>
            <span style={styles.fieldLabel}>Income $4,200/mo from May 2025 for</span>
            <div style={styles.toggleWrap}>
              <button onClick={() => setExtendRent(false)}
                style={{ ...styles.toggle, ...(!extendRent ? styles.toggleOn : {}) }}>2 years</button>
              <button onClick={() => setExtendRent(true)}
                style={{ ...styles.toggle, ...(extendRent ? styles.toggleOn : {}) }}>3 years</button>
            </div>
          </div>
        </section>

        {/* Headline */}
        <section style={styles.headline}>
          <div style={styles.headlineLabel}>BREAKEVEN SALE PRICE</div>
          <div style={styles.headlineNum}>{sgd(calc.breakeven)}</div>
          <div style={styles.headlineSub}>
            {Number.isFinite(gain)
              ? <>{gain >= 0 ? "+" : ""}{sgd(gain)} over your {sgd(PP)} purchase ({gainPct.toFixed(1)}%) just to break even</>
              : "commission + SSD are ≥ 100% of the sale price — no breakeven price exists"}
          </div>
        </section>

        {/* Breakdown */}
        <section style={styles.section}>
          <h2 style={styles.h2}>What you must recover</h2>
          <Row k="Purchase price" v={PP} />
          <Row k="Buying costs (BSD $46,100 · valuation $491 · legal $2,800)" v={BUYING_COSTS} />
          <Row k={`Holding costs · ${t} mo (maint+ins $${MAINT_INS.toFixed(0)} + tax $${Number(taxMo||0)})/mo`} v={calc.holding} />
          <Row k={`Mortgage interest paid over ${t} mo`} v={calc.interest} />
          <Row k={`Extra-loan interest paid over ${t} mo (2.6% loan; the 0% loan costs nothing)`} v={calc.extra.interest} />
          <Row k="Sale legal fee" v={Number(legalSell || 0)} />
          <Row k={`− Income received · ${calc.income.n} × $${INCOME_MONTHLY.toLocaleString()}/mo`} v={-calc.income.total} />
          <Row k="Subtotal to recover" v={calc.numerator} bold />
          <div style={styles.note}>
            ÷ (1 − {Number(commPct || 0)}%×1.09 commission − {(calc.sr*100).toFixed(0)}% SSD) grosses this up to the price above,
            because commission &amp; SSD are charged on the sale price itself.
          </div>
        </section>

        {/* Expected price */}
        <section style={styles.section}>
          <h2 style={styles.h2}>Test an actual sale price</h2>
          <div style={styles.priceInputWrap}>
            <span style={styles.dollar}>$</span>
            <input
              style={styles.priceInput}
              placeholder="e.g. 1850000"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
            />
          </div>

          {sale && (
            <div style={styles.saleGrid}>
              <div style={styles.saleCol}>
                <div style={styles.colTitle}>ECONOMIC PROFIT (are you ahead?)</div>
                <Row k="Sale price" v={price} />
                <Row k="− Purchase + buying costs" v={-(PP + BUYING_COSTS)} />
                <Row k="− Holding + interest" v={-(calc.holding + calc.interest)} />
                <Row k="− Extra-loan interest" v={-calc.extra.interest} />
                <Row k="+ Income received" v={calc.income.total} />
                <Row k={`− Selling (comm + legal)`} v={-sale.selling} />
                <Row k={`− SSD @ ${(calc.sr*100).toFixed(0)}%`} v={-sale.ssd} />
                <Row k="Net profit" v={sale.profit} bold
                  color={sale.profit >= 0 ? "#1c5d4e" : "#7a1f2b"} />
              </div>
              <div style={styles.saleCol}>
                <div style={styles.colTitle}>CASH AT COMPLETION (where money goes)</div>
                <Row k="Sale price" v={price} />
                <Row k="− Bank loan repaid" v={-calc.bal} />
                <Row k="− Extra loans repaid (unpaid balance)" v={-calc.extra.balance} />
                <Row k="− Selling costs + SSD" v={-(sale.selling + sale.ssd)} />
                <Row k={`− CPF refund (incl. $${Math.round(calc.cpf.interest).toLocaleString()} interest)`} v={-calc.cpf.total} />
                <Row k="Liquid cash in hand" v={sale.liquid} bold color="#1a1a17" />
                <div style={styles.cpfNote}>
                  The {sgd(calc.cpf.total)} CPF refund returns to your CPF account — still yours.
                  Your total realised wealth ≈ liquid cash + CPF refund = {sgd(sale.liquid + calc.cpf.total)}.
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Profit at sale, traced through your pocket */}
        <section style={styles.section}>
          <h2 style={styles.h2}>Profit at sale, with the extra loans</h2>
          {!ledger && <div style={styles.note}>Enter a sale price above to see every dollar in and out.</div>}
          {ledger && (
            <>
              <div style={styles.colTitle}>RENT VS EXTRA-LOAN INSTALLMENTS</div>
              <Row k={`+ Rent received · ${calc.income.n} × $${INCOME_MONTHLY.toLocaleString()}/mo`} v={calc.income.total} />
              <Row k="− Extra-loan installments paid ($2,000 + $4,000/mo)" v={-calc.extra.paid} />
              <Row k="Net rent after installments" v={ledger.netRent} bold />

              <div style={{ ...styles.colTitle, marginTop: 14 }}>MONEY YOU PUT IN</div>
              <Row k="− Own cash at purchase (down payment + buying costs − CPF − extra loans)" v={-ledger.ownCash} />
              <Row k="− CPF at purchase" v={-CPF_INITIAL} />
              <Row k={`− Mortgage payments · ${t} × $${Math.round(MONTHLY_PAYMENT).toLocaleString()} (CPF $${CPF_MONTHLY.toLocaleString()} + cash $${Math.round(MONTHLY_PAYMENT - CPF_MONTHLY).toLocaleString()})`} v={-ledger.mortgagePaid} />
              <Row k={`− Holding costs · ${t} mo`} v={-calc.holding} />
              <Row k="Total you put in" v={-ledger.putIn} bold />

              <div style={{ ...styles.colTitle, marginTop: 14 }}>AT SALE</div>
              <Row k="Sale price" v={price} />
              <Row k="− Bank loan repaid" v={-calc.bal} />
              <Row k="− Extra loans repaid (unpaid balance)" v={-calc.extra.balance} />
              <Row k="− Selling costs + SSD" v={-(sale.selling + sale.ssd)} />
              <Row k="Proceeds (liquid cash + CPF refund)" v={ledger.proceeds} bold />

              <Row k="Net profit (sum of the three subtotals)" v={ledger.profit} bold
                color={ledger.profit >= 0 ? "#1c5d4e" : "#7a1f2b"} />
              <div style={styles.note}>
                This is the same net profit as in the section above, traced through your pocket.
                Installments and mortgage payments are mostly principal.
                Each dollar of principal you repay lowers the balance that the sale repays, so it cancels out.
                Only interest is a real cost: the extra loans cost {sgd(calc.extra.interest)} in interest by this month.
                CPF counts as your money on both sides: what you paid in, and the refund to your CPF account.
              </div>
            </>
          )}
        </section>

        {/* Target return */}
        <section style={styles.section}>
          <h2 style={styles.h2}>Sell-price for a target annual return</h2>
          <div style={styles.targetControls}>
            <div style={{ flex: "0 0 180px" }}>
              <Field label="Target return / year" value={targetPct} onChange={setTargetPct} suffix="%" />
            </div>
            <div style={styles.toggleWrap}>
              <button onClick={() => setReturnMode("compound")}
                style={{ ...styles.toggle, ...(returnMode === "compound" ? styles.toggleOn : {}) }}>Compound</button>
              <button onClick={() => setReturnMode("simple")}
                style={{ ...styles.toggle, ...(returnMode === "simple" ? styles.toggleOn : {}) }}>Simple</button>
            </div>
          </div>

          <div style={styles.headline}>
            <div style={styles.headlineLabel}>SELL FOR AT LEAST</div>
            <div style={styles.headlineNum}>{sgd(target.reqPrice)}</div>
            <div style={styles.headlineSub}>
              to earn {targetPct}%/yr ({returnMode}) on {sgd(target.equity)} upfront capital over {target.years.toFixed(1)} yrs
            </div>
          </div>

          <Row k="Upfront capital invested (down payment + buying costs − extra loans)" v={target.equity} />
          <Row k={`Target net profit (${returnMode}, ${target.years.toFixed(1)} yrs)`} v={target.profitNeeded} />
          <Row k="Breakeven price (this holding period)" v={calc.breakeven} />
          <Row k="Required sale price" v={target.reqPrice} bold color="#1c5d4e" />
          <Row k="— gain over your purchase price" v={target.reqPrice - PP} />
          <div style={styles.note}>
            Return is measured on the {sgd(target.equity)} you put in upfront (down payment + stamp duty, valuation &amp; legal,
            minus the {sgd(EXTRA_TOTAL)} that the extra loans paid).
            Monthly mortgage &amp; maintenance are treated as carrying costs — already netted out of the profit figure — not as
            additional invested capital. SSD &amp; commission for this holding period are applied to the higher price too.
          </div>
        </section>

        {/* Chart */}
        <section style={styles.section}>
          <h2 style={styles.h2}>Breakeven price by holding period</h2>
          <div style={styles.chartNote}>
            Notice the cliffs as SSD steps down. Breakeven is lowest just after the 3-year mark.
          </div>
          <div style={{ width: "100%", height: 280 }}>
            <ResponsiveContainer>
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid stroke="#e3ddd0" strokeDasharray="2 4" />
                <ReferenceArea x1={1} x2={12} fill="#7a1f2b" fillOpacity={0.06} />
                <ReferenceArea x1={12} x2={24} fill="#7a1f2b" fillOpacity={0.04} />
                <ReferenceArea x1={24} x2={36} fill="#7a1f2b" fillOpacity={0.02} />
                <XAxis dataKey="m" tick={{ fontSize: 11, fontFamily: "IBM Plex Mono", fill: "#6b6456" }}
                  label={{ value: "months held", position: "insideBottom", offset: -2, fontSize: 11, fill: "#6b6456" }} />
                <YAxis tickFormatter={(v) => `${(v/1e6).toFixed(2)}M`} domain={["auto","auto"]}
                  tick={{ fontSize: 11, fontFamily: "IBM Plex Mono", fill: "#6b6456" }} width={52} />
                <Tooltip
                  formatter={(v) => [sgd(v), "Breakeven"]}
                  labelFormatter={(m) => `${m} months · ~${dateLabel(m)} · SSD ${(ssdRate(m)*100).toFixed(0)}%`}
                  contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 12, borderRadius: 8, border: "1px solid #d8d0c0" }}
                />
                <ReferenceLine x={12} stroke="#bfae90" />
                <ReferenceLine x={24} stroke="#bfae90" />
                <ReferenceLine x={36} stroke="#bfae90" />
                <ReferenceLine x={t} stroke="#7a1f2b" strokeWidth={2} strokeDasharray="4 3" />
                <Line type="monotone" dataKey="be" stroke="#7a1f2b" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <footer style={styles.footer}>
          <strong>Assumptions to confirm:</strong> SSD clock starts from your OTP acceptance date (may be 1–2 months before Feb 2025);
          property tax, sale legal fee and commission are adjustable above and currently estimates;
          CPF interest compounded monthly at 2.5%; $4,200/month income from May 2025 for 2 years (or 3 with the toggle) is credited at face value,
          matching the nominal treatment of mortgage and holding costs;
          extra loans ($134,200 @ 2.6% at $2,000/mo, $100,000 @ 0% at $4,000/mo) start their installments with the mortgage,
          only their interest is a cost, and any unpaid balance is repaid from the sale; SSD on higher of price or market value.
          This is a calculation tool, not financial advice.
        </footer>
      </div>
    </div>
  );
}

function Row({ k, v, bold, color }) {
  return (
    <div style={{ ...styles.row, ...(bold ? styles.rowBold : {}) }}>
      <span style={styles.rowK}>{k}</span>
      <span style={{ ...styles.rowV, color: color || (bold ? "#1a1a17" : "#3a352c") }}>
        {sgd(v)}
      </span>
    </div>
  );
}

function Field({ label, value, onChange, prefix, suffix }) {
  return (
    <label style={styles.field}>
      <span style={styles.fieldLabel}>{label}</span>
      <div style={styles.fieldInputWrap}>
        {prefix && <span style={styles.affix}>{prefix}</span>}
        <input type="number" value={value} onChange={(e) => onChange(e.target.value)} style={styles.fieldInput} />
        {suffix && <span style={styles.affix}>{suffix}</span>}
      </div>
    </label>
  );
}

const styles = {
  wrap: { background: "#ece6d9", padding: "28px 16px", fontFamily: "'IBM Plex Mono', monospace", minHeight: "100%" },
  card: { maxWidth: 760, margin: "0 auto", background: "#f6f2e9", border: "1px solid #ddd4c2",
    borderRadius: 14, padding: "32px 30px", boxShadow: "0 20px 60px -30px rgba(70,50,20,0.5)" },
  header: { borderBottom: "1px solid #e0d8c6", paddingBottom: 18, marginBottom: 22 },
  kicker: { fontSize: 10.5, letterSpacing: 2, color: "#9a8f76", fontWeight: 600 },
  h1: { fontFamily: "'Fraunces', serif", fontWeight: 800, fontSize: 36, color: "#1a1a17", margin: "8px 0 6px", lineHeight: 1 },
  sub: { fontSize: 12.5, color: "#6b6456", lineHeight: 1.5, margin: 0 },
  controls: { marginBottom: 8 },
  sliderRow: { marginBottom: 18 },
  sliderHead: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 },
  label: { fontSize: 12, color: "#6b6456" },
  bigMonth: { fontFamily: "'Fraunces', serif", fontSize: 19, fontWeight: 600, color: "#1a1a17" },
  dateEm: { fontStyle: "italic", fontSize: 12, color: "#9a8f76", fontWeight: 400 },
  slider: { width: "100%", accentColor: "#7a1f2b", height: 4 },
  ssdBadge: { display: "inline-block", marginTop: 12, color: "#f6f2e9", fontSize: 11.5, fontWeight: 600,
    padding: "5px 12px", borderRadius: 20, letterSpacing: 0.3 },
  inputGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginTop: 6 },
  rentRow: { display: "flex", alignItems: "center", gap: 12, marginTop: 14, flexWrap: "wrap" },
  field: { display: "flex", flexDirection: "column", gap: 5 },
  fieldLabel: { fontSize: 10.5, color: "#9a8f76", letterSpacing: 0.3 },
  fieldInputWrap: { display: "flex", alignItems: "center", background: "#fff", border: "1px solid #ddd4c2",
    borderRadius: 7, padding: "0 8px" },
  affix: { fontSize: 11, color: "#9a8f76" },
  fieldInput: { border: "none", outline: "none", width: "100%", padding: "8px 4px", fontSize: 13,
    fontFamily: "'IBM Plex Mono', monospace", background: "transparent", color: "#1a1a17" },
  headline: { background: "#1a1a17", borderRadius: 12, padding: "22px 24px", margin: "18px 0 6px", textAlign: "center" },
  headlineLabel: { fontSize: 10.5, letterSpacing: 2.5, color: "#bfae90", fontWeight: 600 },
  headlineNum: { fontFamily: "'Fraunces', serif", fontWeight: 800, fontSize: 46, color: "#f6f2e9", lineHeight: 1.05, margin: "6px 0" },
  headlineSub: { fontSize: 12, color: "#c9bfa8" },
  section: { marginTop: 26 },
  h2: { fontFamily: "'Fraunces', serif", fontSize: 18, fontWeight: 600, color: "#1a1a17", margin: "0 0 10px",
    borderBottom: "1px solid #e0d8c6", paddingBottom: 6 },
  row: { display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "5px 0", fontSize: 12.5, gap: 14 },
  rowBold: { borderTop: "1px solid #e0d8c6", marginTop: 4, paddingTop: 9, fontWeight: 600, fontSize: 13.5 },
  rowK: { color: "#6b6456", flex: 1 },
  rowV: { fontWeight: 500, whiteSpace: "nowrap" },
  note: { fontSize: 11, color: "#9a8f76", marginTop: 10, lineHeight: 1.5, fontStyle: "italic" },
  priceInputWrap: { display: "flex", alignItems: "center", background: "#fff", border: "1.5px solid #ddd4c2",
    borderRadius: 9, padding: "0 14px", maxWidth: 280 },
  dollar: { fontSize: 18, color: "#9a8f76", fontFamily: "'Fraunces', serif" },
  priceInput: { border: "none", outline: "none", width: "100%", padding: "12px 8px", fontSize: 20,
    fontFamily: "'Fraunces', serif", fontWeight: 600, background: "transparent", color: "#1a1a17" },
  saleGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22, marginTop: 16 },
  saleCol: {},
  colTitle: { fontSize: 10.5, letterSpacing: 1, color: "#9a8f76", fontWeight: 600, marginBottom: 6 },
  cpfNote: { fontSize: 10.5, color: "#9a8f76", marginTop: 8, lineHeight: 1.5, fontStyle: "italic" },
  chartNote: { fontSize: 11.5, color: "#9a8f76", marginBottom: 10, fontStyle: "italic" },
  targetControls: { display: "flex", gap: 16, alignItems: "flex-end", marginBottom: 16, flexWrap: "wrap" },
  toggleWrap: { display: "flex", border: "1px solid #ddd4c2", borderRadius: 7, overflow: "hidden", height: 37 },
  toggle: { border: "none", background: "#fff", padding: "0 18px", fontSize: 12,
    fontFamily: "'IBM Plex Mono', monospace", color: "#6b6456", cursor: "pointer" },
  toggleOn: { background: "#1a1a17", color: "#f6f2e9" },
  footer: { marginTop: 26, paddingTop: 16, borderTop: "1px solid #e0d8c6", fontSize: 10.5,
    color: "#9a8f76", lineHeight: 1.6 },
};
