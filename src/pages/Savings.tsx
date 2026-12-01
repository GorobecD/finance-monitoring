import { useState } from "react";
import { useStore } from "../store";
import { Bar, CurSelect, DelBtn, Empty, Field, Modal, Panel, Ring, Stat, num } from "../ui";
import { cushionInfo, daysBetween, fmt, potBalance, potHoldings, rateOf, todayStr, uid, toDisp, fromDisp, SYM, displayCur } from "../calc";
import type { Cur, Pot } from "../types";
import { fxEmit } from "../fx/engine";

export default function Savings() {
  const { data } = useStore();
  const cush = cushionInfo(data);
  const [potEdit, setPotEdit] = useState<Pot | "new" | null>(null);
  const [move, setMove] = useState<{ potId: string; out: boolean } | null>(null);
  const [hold, setHold] = useState<string | null>(null);
  const [guess, setGuess] = useState(false);
  const goals = data.pots.filter((p) => !p.isCushion);

  const quick = (potId: string, out: boolean) => setMove({ potId, out });

  return (
    <div className="grid">
      <Panel title="ФІНАНСОВА ПОДУШКА" className="span-12" accent="green">
        <div className="cushion-big">
          <Ring
            pct={cush.needsGuess ? 0 : cush.pct}
            size={170}
            label={cush.needsGuess ? "?" : `${Math.round(cush.pct * 100)}%`}
            sub={cush.needsGuess ? "вкажи витрати" : `${cush.months.toFixed(1)} / ${data.settings.cushionMonths} міс`}
          />
          <div className="stats-row">
            <Stat label="НАКОПИЧЕНО" value={fmt(cush.balance)} sub={holdingsText(cush.holdings)} tone="green" />
            <Stat label="ЦІЛЬ" value={cush.target > 0 ? fmt(cush.target) : "—"} sub={cush.needsGuess ? "невідомі місячні витрати" : `${data.settings.cushionMonths} × середні витрати`} tone="cyan" />
            <Stat
              label="СЕРЕДНІ ВИТРАТИ / МІС"
              value={cush.needsGuess ? "—" : fmt(cush.avg)}
              sub={cush.needsGuess ? "немає витрат у програмі" : cush.avgIsGuess ? "орієнтовно, вказано вручну" : "за останні 3 міс з даними"}
              tone="magenta"
            />
            {cush.needsGuess ? (
              <Stat label="ЩО РОБИТИ" value="↓" sub="вкажи, скільки витрачаєш на місяць, — і порахую ціль" tone="yellow" />
            ) : cush.balance > cush.target ? (
              <Stat label="НАДЛИШОК" value={fmt(cush.balance - cush.target)} sub={`понад ціль (${cush.months.toFixed(1)} міс замість ${data.settings.cushionMonths}) — можна інвестувати`} tone="cyan" />
            ) : (
              <Stat label="ЗАЛИШИЛОСЬ" value={fmt(cush.target - cush.balance)} sub="пріоритет №1 для 20% із ЗП" tone="yellow" />
            )}
          </div>
          {cush.pot && (
            <div className="col gap">
              <button className="btn green" onClick={() => quick(cush.pot!.id, false)}>
                + Поповнити
              </button>
              <button className="btn ghost" onClick={() => quick(cush.pot!.id, true)}>
                − Зняти
              </button>
              <button className="btn ghost" onClick={() => setHold(cush.pot!.id)} title="Вказати, що вже лежить у подушці">
                ✎ Що вже є
              </button>
              <button className={`btn ${cush.needsGuess ? "primary" : "ghost"}`} onClick={() => setGuess(true)} title="Скільки ти витрачаєш на місяць">
                {cush.needsGuess ? "Вказати витрати" : "✎ Витрати/міс"}
              </button>
            </div>
          )}
        </div>
      </Panel>

      <Panel
        title="ЦІЛІ ЗАОЩАДЖЕНЬ"
        className="span-12"
        accent="yellow"
        right={
          <button className="btn primary sm" onClick={() => setPotEdit("new")}>
            + Ціль
          </button>
        }
      >
        {goals.length === 0 ? (
          <Empty>Додай ціль: ноутбук, відпустка, авто… — і побачиш, скільки відкладати щомісяця.</Empty>
        ) : (
          <div className="cards">
            {goals.map((p) => {
              const bal = potBalance(data, p.id);
              const left = Math.max(0, p.target - bal);
              const monthsLeft = p.deadline ? Math.max(1, Math.ceil(daysBetween(todayStr(), p.deadline) / 30.4)) : 0;
              const perMonth = p.deadline && left > 0 ? left / monthsLeft : 0;
              const overdue = p.deadline ? p.deadline < todayStr() && left > 0 : false;
              return (
                <div key={p.id} className="goal-card">
                  <div className="goal-head">
                    <span className="goal-ico">{p.icon}</span>
                    <span className="goal-name">{p.name}</span>
                    <button className="icon-btn" onClick={() => setPotEdit(p)}>
                      ✎
                    </button>
                  </div>
                  <div className="goal-amt">
                    {fmt(bal)} {p.target > 0 && <span className="muted">/ {fmt(p.target)}</span>}
                  </div>
                  {p.target > 0 && <Bar value={bal} max={p.target} tone={bal >= p.target ? "green" : "yellow"} />}
                  <div className="goal-meta muted">
                    {p.target > 0 && bal >= p.target
                      ? "✓ ціль досягнута"
                      : overdue
                        ? `дедлайн минув · бракує ${fmt(left)}`
                        : perMonth > 0
                          ? `${fmt(perMonth)}/міс до ${p.deadline}`
                          : p.target > 0
                            ? `бракує ${fmt(left)}`
                            : "без цільової суми"}
                  </div>
                  <div className="row gap">
                    <button className="btn green sm" onClick={() => quick(p.id, false)}>
                      + Поповнити
                    </button>
                    <button className="btn ghost sm" onClick={() => quick(p.id, true)}>
                      − Зняти
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
      {potEdit && <PotModal pot={potEdit === "new" ? null : potEdit} onClose={() => setPotEdit(null)} />}
      {guess && <GuessModal onClose={() => setGuess(false)} />}
      {hold && <HoldingsModal potId={hold} onClose={() => setHold(null)} />}
      {move && <MoveModal potId={move.potId} out={move.out} onClose={() => setMove(null)} />}
    </div>
  );
}

const holdingsText = (h: Record<Cur, number>) => {
  const n = (v: number) => new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 }).format(v);
  const parts: string[] = [];
  if (h.UAH) parts.push("₴" + n(h.UAH));
  if (h.USD) parts.push("$" + n(h.USD));
  if (h.EUR) parts.push("€" + n(h.EUR));
  return h.USD || h.EUR ? parts.join(" · ") : undefined;
};

function MoveModal({ potId, out, onClose }: { potId: string; out: boolean; onClose: () => void }) {
  const { data, update } = useStore();
  const pot = data.pots.find((p) => p.id === potId)!;
  const live = data.accounts.filter((a) => !a.archived);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Cur>(displayCur());
  const [accountId, setAccountId] = useState(data.settings.defaultAccount ?? live[0]?.id);
  const have = potHoldings(data, potId)[currency];
  const rate = rateOf(currency, data.settings.rates);
  const v = num(amount);
  const tooMuch = out && v > have + 1e-9;

  const save = () => {
    if (v <= 0 || tooMuch) return;
    const sign = out ? -1 : 1;
    update((d) =>
      d.txs.push({ id: uid(), date: todayStr(), type: "transfer", amount: v * sign, currency, uah: v * rate * sign, potId, accountId }),
    );
    fxEmit("transfer");
    onClose();
  };
  return (
    <Modal title={`${out ? "Зняти з" : "Поповнити"}: ${pot.name}`} onClose={onClose}>
      <div className="form-grid">
        <Field label="Сума">
          <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
        </Field>
        <Field label="Валюта">
          <CurSelect value={currency} onChange={setCurrency} />
        </Field>
        {live.length > 1 && (
          <Field label={out ? "На рахунок" : "З рахунку"} wide>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {live.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.icon} {a.name} · {a.currency}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      {currency !== "UAH" && v > 0 && <div className="hint">≈ {fmt(v * rate)} за курсом НБУ {rate.toFixed(2)}</div>}
      {out && <div className="hint">У подушці зараз: {fmt(have, currency, currency === "UAH" ? 0 : 2)}</div>}
      {tooMuch && <div className="hint neg">Більше, ніж є в подушці в цій валюті.</div>}
      <div className="hint">{out ? "Гроші повернуться на обраний рахунок." : "Сума спишеться з обраного рахунку (вільних коштів)."}</div>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Скасувати
        </button>
        <button className="btn primary" onClick={save} disabled={v <= 0 || tooMuch}>
          Зберегти
        </button>
      </div>
    </Modal>
  );
}

/** Monthly expenses: used for the cushion target until real expenses exist in the app. */
function GuessModal({ onClose }: { onClose: () => void }) {
  const { data, update } = useStore();
  const info = cushionInfo(data);
  const shown = data.settings.expenseGuess ? String(Math.round(toDisp(data.settings.expenseGuess))) : "";
  const [v, setV] = useState(shown);
  const months = data.settings.cushionMonths;
  const x = num(v);
  const bal = toDisp(info.balance);
  const save = () => {
    update((d) => void (d.settings.expenseGuess = x > 0 ? fromDisp(x) : undefined));
    onClose();
  };
  return (
    <Modal title="Скільки ти витрачаєш на місяць" onClose={onClose}>
      <div className="form-grid">
        <Field label={`Витрати на місяць, ${SYM[displayCur()]}`} wide>
          <input autoFocus inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="обов'язкові + звичайні" />
        </Field>
      </div>
      {x > 0 && (
        <div className="hold-total">
          Ціль подушки ({months} міс): <b>{fmt(fromDisp(x * months))}</b>
          <div className="muted small">
            Твоя подушка {fmt(info.balance)} = {(bal / x).toFixed(1)} міс витрат
            {bal > x * months ? ` · надлишок ${fmt(fromDisp(bal - x * months))}` : ` · бракує ${fmt(fromDisp(x * months - bal))}`}
          </div>
        </div>
      )}
      <div className="hint">Це лише стартова оцінка. Щойно в програмі з'являться реальні витрати за місяць, береться їхнє середнє, а це число більше не використовується.</div>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Скасувати
        </button>
        <button className="btn primary" onClick={save} disabled={x <= 0}>
          Зберегти
        </button>
      </div>
    </Modal>
  );
}

/** Enter / reconcile what the pot already holds, per currency. No account is debited. */
function HoldingsModal({ potId, onClose }: { potId: string; onClose: () => void }) {
  const { data, update } = useStore();
  const pot = data.pots.find((p) => p.id === potId)!;
  const now = potHoldings(data, potId);
  const [f, setF] = useState<Record<Cur, string>>({ UAH: String(now.UAH || ""), USD: String(now.USD || ""), EUR: String(now.EUR || "") });
  const guessShown = data.settings.expenseGuess ? String(Math.round(toDisp(data.settings.expenseGuess))) : "";
  const [guess, setGuess] = useState(guessShown);
  const r = data.settings.rates;
  const total = num(f.UAH) + num(f.USD) * rateOf("USD", r) + num(f.EUR) * rateOf("EUR", r);
  const showGuess = !!pot.isCushion;

  const save = () => {
    update((d) => {
      const p = d.pots.find((x) => x.id === potId)!;
      const init = { UAH: p.initial?.UAH ?? 0, USD: p.initial?.USD ?? 0, EUR: p.initial?.EUR ?? 0 };
      for (const c of ["UAH", "USD", "EUR"] as Cur[]) init[c] += num(f[c]) - now[c];
      p.initial = init;
      if (showGuess && guess !== guessShown) d.settings.expenseGuess = fromDisp(num(guess)) || undefined;
    });
    onClose();
  };
  return (
    <Modal title={`Що вже є: ${pot.name}`} onClose={onClose}>
      <div className="form-grid three">
        <Field label="₴ гривня">
          <input autoFocus inputMode="decimal" value={f.UAH} onChange={(e) => setF({ ...f, UAH: e.target.value })} placeholder="0" />
        </Field>
        <Field label="$ долар">
          <input inputMode="decimal" value={f.USD} onChange={(e) => setF({ ...f, USD: e.target.value })} placeholder="0" />
        </Field>
        <Field label="€ євро">
          <input inputMode="decimal" value={f.EUR} onChange={(e) => setF({ ...f, EUR: e.target.value })} placeholder="0" />
        </Field>
      </div>
      <div className="hold-total">
        Разом: <b>{fmt(total)}</b>
        <span className="muted small">
          {" "}
          · $ {r.USD.toFixed(2)} · € {r.EUR.toFixed(2)}
        </span>
      </div>
      {showGuess && (
        <div className="form-grid" style={{ marginTop: 6 }}>
          <Field label={`Витрати на місяць, ${SYM[displayCur()]} ${cushionInfo(data).needsGuess ? "(потрібно, щоб порахувати ціль)" : "(орієнтовно)"}`} wide>
            <input inputMode="decimal" value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="напр. 30000" />
          </Field>
        </div>
      )}
      <div className="hint">
        Впиши, скільки <b>зараз реально є</b> в кожній валюті — це не списується з рахунків, просто фіксується склад.
        {showGuess && " Орієнтовні витрати потрібні, щоб порахувати ціль подушки, поки в програмі немає історії витрат; потім береться реальне середнє."}
      </div>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Скасувати
        </button>
        <button className="btn primary" onClick={save}>
          Зберегти
        </button>
      </div>
    </Modal>
  );
}

function PotModal({ pot, onClose }: { pot: Pot | null; onClose: () => void }) {
  const { data, update } = useStore();
  const [name, setName] = useState(pot?.name ?? "");
  const [icon, setIcon] = useState(pot?.icon ?? "★");
  const targetShown = pot?.target ? String(Math.round(toDisp(pot.target))) : "";
  const [target, setTarget] = useState(targetShown);
  const [deadline, setDeadline] = useState(pot?.deadline ?? "");
  const bal = pot ? potBalance(data, pot.id) : 0;
  const save = () => {
    if (!name.trim()) return;
    update((d) => {
      const p: Pot = { ...pot, id: pot?.id ?? uid(), name: name.trim(), icon: icon || "★", target: target === targetShown ? (pot?.target ?? 0) : fromDisp(num(target)), deadline: deadline || undefined };
      const i = d.pots.findIndex((x) => x.id === p.id);
      if (i >= 0) d.pots[i] = p;
      else d.pots.push(p);
    });
    onClose();
  };
  return (
    <Modal title={pot ? "Ціль" : "Нова ціль"} onClose={onClose}>
      <div className="form-grid">
        <Field label="Назва">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Символ">
          <input value={icon} maxLength={2} onChange={(e) => setIcon(e.target.value)} />
        </Field>
        <Field label={`Цільова сума, ${SYM[displayCur()]}`}>
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
        <Field label="Дедлайн">
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </Field>
      </div>
      <div className="modal-actions">
        {pot && (
          <div className="mr-auto">
            {Math.abs(bal) > 0.5 ? (
              <span className="muted small">спершу зніми {fmt(bal)}</span>
            ) : (
              <DelBtn
                onDelete={() => {
                  update((d) => {
                    d.pots = d.pots.filter((x) => x.id !== pot.id);
                    d.txs = d.txs.filter((t) => t.potId !== pot.id);
                  });
                  onClose();
                }}
              />
            )}
          </div>
        )}
        <button className="btn ghost" onClick={onClose}>
          Скасувати
        </button>
        <button className="btn primary" onClick={save}>
          Зберегти
        </button>
      </div>
    </Modal>
  );
}
