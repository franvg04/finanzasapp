import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import {
  Bar, BarChart, Area, AreaChart, Cell, CartesianGrid, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { Schema } from '../amplify/data/resource';
import outputs from '../amplify_outputs.json';
import './index.css';

Amplify.configure(outputs);
const client = generateClient<Schema>();

type Tx = { id: string; type: 'INCOME' | 'EXPENSE'; amount: number; category: string; date: string; description?: string | null };

const CATS = {
  EXPENSE: ['Vivienda', 'Comida', 'Transporte', 'Servicios', 'Salud', 'Ocio', 'Ropa', 'Educación', 'Otros'],
  INCOME: ['Sueldo', 'Freelance', 'Inversiones', 'Regalo', 'Otros'],
} as const;
const COLORS = ['#34C759', '#0A84FF', '#AF52DE', '#FF9F0A', '#FF375F', '#5AC8FA', '#FFD60A', '#64D2FF', '#8E8E93'];
const tip = { background: 'var(--card-solid)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,.15)', color: 'var(--text)' };

const fmt = (n: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const signed = (t: Tx) => (t.type === 'INCOME' ? t.amount : -t.amount);

function Stat({ label, value, tone, bar }: { label: string; value: string; tone?: 'good' | 'bad'; bar?: number }) {
  return (
    <div className="glass stat">
      <small>{label}</small>
      <b className={tone}>{value}</b>
      {bar !== undefined && <div className="bar"><div style={{ width: `${bar}%` }} /></div>}
    </div>
  );
}

function Dashboard({ signOut, email }: { signOut?: () => void; email?: string }) {
  const [items, setItems] = useState<Tx[]>([]);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [type, setType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [form, setForm] = useState({ amount: '', date: today(), category: CATS.EXPENSE[0] as string, description: '' });

  useEffect(() => {
    const sub = client.models.Transaction.observeQuery().subscribe({
      next: ({ items }) => setItems([...items] as unknown as Tx[]),
    });
    return () => sub.unsubscribe();
  }, []);

  const monthTx = useMemo(() => items.filter((t) => t.date.startsWith(month)), [items, month]);
  const inc = monthTx.filter((t) => t.type === 'INCOME').reduce((a, t) => a + t.amount, 0);
  const exp = monthTx.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + t.amount, 0);
  const bal = inc - exp;
  const rate = inc > 0 ? Math.round((bal / inc) * 100) : 0;
  const total = items.reduce((a, t) => a + signed(t), 0);

  const months = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(y, m - 1 - (5 - i), 1);
      return { key: keyOf(d), label: d.toLocaleDateString('es-AR', { month: 'short' }) };
    });
  }, [month]);

  const series = useMemo(() => {
    let run = items.filter((t) => t.date < months[0].key + '-01').reduce((a, t) => a + signed(t), 0);
    return months.map((m) => {
      const ts = items.filter((t) => t.date.startsWith(m.key));
      const i = ts.filter((t) => t.type === 'INCOME').reduce((a, t) => a + t.amount, 0);
      const e = ts.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + t.amount, 0);
      run += i - e;
      return { name: m.label, Ingresos: i, Gastos: e, Saldo: run };
    });
  }, [items, months]);

  const byCat = useMemo(() => {
    const map: Record<string, number> = {};
    monthTx.filter((t) => t.type === 'EXPENSE').forEach((t) => { map[t.category] = (map[t.category] || 0) + t.amount; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [monthTx]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!(amount > 0)) return;
    await client.models.Transaction.create({
      type,
      amount: Math.round(amount * 100) / 100,
      category: form.category,
      date: form.date,
      description: form.description.trim() || null,
    });
    setMonth(form.date.slice(0, 7));
    setForm({ ...form, amount: '', description: '' });
  };

  return (
    <div className="app">
      <header className="glass nav">
        <div className="brand">Finanzas</div>
        <div className="nav-right">
          <input type="month" className="pill" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          <span className="muted small">{email}</span>
          {signOut && <button className="pill-btn" onClick={signOut}>Salir</button>}
        </div>
      </header>

      <section className="stats">
        <Stat label="Saldo del mes" value={fmt(bal)} tone={bal >= 0 ? 'good' : 'bad'} />
        <Stat label="Ingresos" value={fmt(inc)} tone="good" />
        <Stat label="Gastos" value={fmt(exp)} tone="bad" />
        <Stat label="Ahorro" value={`${rate}%`} bar={Math.max(0, Math.min(100, rate))} />
        <Stat label="Patrimonio" value={fmt(total)} />
      </section>

      <section className="charts">
        <div className="card">
          <h3>Ingresos y gastos</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={series} barGap={6}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="name" stroke="var(--muted)" tickLine={false} axisLine={false} />
              <YAxis stroke="var(--muted)" tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip formatter={(v: number) => fmt(v)} contentStyle={tip} cursor={{ fill: 'var(--hover)' }} />
              <Legend />
              <Bar dataKey="Ingresos" fill="#34C759" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Gastos" fill="#FF375F" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3>Gastos por categoría</h3>
          {byCat.length === 0 ? <p className="muted empty">Sin gastos este mes</p> : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={62} outerRadius={96} paddingAngle={3} stroke="none">
                  {byCat.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} contentStyle={tip} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card wide">
          <h3>Saldo acumulado</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={series}>
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0A84FF" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#0A84FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="name" stroke="var(--muted)" tickLine={false} axisLine={false} />
              <YAxis stroke="var(--muted)" tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip formatter={(v: number) => fmt(v)} contentStyle={tip} />
              <Area type="monotone" dataKey="Saldo" stroke="#0A84FF" strokeWidth={3} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="grid2">
        <form className="card" onSubmit={add}>
          <h3>Nuevo movimiento</h3>
          <div className="seg">
            <button type="button" className={type === 'EXPENSE' ? 'on' : ''}
              onClick={() => { setType('EXPENSE'); setForm({ ...form, category: CATS.EXPENSE[0] }); }}>Gasto</button>
            <button type="button" className={type === 'INCOME' ? 'on' : ''}
              onClick={() => { setType('INCOME'); setForm({ ...form, category: CATS.INCOME[0] }); }}>Ingreso</button>
          </div>
          <input className="field" type="number" min="0" step="0.01" placeholder="Monto" required
            value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <div className="row">
            <input className="field" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATS[type].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <input className="field" placeholder="Descripción" maxLength={60} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button className="primary" type="submit">Registrar</button>
        </form>

        <div className="card">
          <h3>Movimientos</h3>
          <div className="list">
            {monthTx.length === 0 && <p className="muted">Sin movimientos este mes.</p>}
            {[...monthTx].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
              <div className="row-item" key={t.id}>
                <div className={`badge ${t.type === 'INCOME' ? 'in' : 'out'}`}>{t.type === 'INCOME' ? '↑' : '↓'}</div>
                <div className="grow">
                  <b>{t.description || t.category}</b>
                  <small>{t.category} · {t.date.split('-').reverse().join('/')}</small>
                </div>
                <span className={t.type === 'INCOME' ? 'good' : 'bad'}>
                  {t.type === 'INCOME' ? '+' : '−'}{fmt(t.amount)}
                </span>
                <button className="x" title="Eliminar" onClick={() => client.models.Transaction.delete({ id: t.id })}>✕</button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  return (
    <Authenticator loginMechanisms={['email']}>
      {({ signOut, user }) => <Dashboard signOut={signOut} email={user?.signInDetails?.loginId} />}
    </Authenticator>
  );
}
