import { useState, useEffect } from "react";
import type { CSSProperties } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, onSnapshot, setDoc, deleteDoc } from "firebase/firestore";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

const firebaseConfig = {
  apiKey: "AIzaSyBCA6XytpHqXbeBCAVMWpRVn-tOIPNYWOU",
  authDomain: "despesas-casa-a3ef4.firebaseapp.com",
  projectId: "despesas-casa-a3ef4",
  storageBucket: "despesas-casa-a3ef4.firebasestorage.app",
  messagingSenderId: "380429966636",
  appId: "1:380429966636:web:421c2a3e4fa804bf97a089"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

const COLORS = ["#4ECDC4","#FF6B6B","#FFD93D","#A78BFA","#6EE7B7","#F9A8D4","#93C5FD","#FCA5A5"];
const CATEGORIAS = ["Aluguel","Alimentação","Contas","Transporte","Saúde","Lazer","Assinaturas","Outros"];
const CATEGORIAS_ICON: Record<string, string> = { "Aluguel":"🏠","Alimentação":"🛒","Contas":"💡","Transporte":"🚗","Saúde":"💊","Lazer":"🎬","Assinaturas":"📱","Outros":"💰" };
const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const hoje = new Date();

function fmt(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface Gasto {
  id: string;
  descricao: string;
  valor: number;
  categoria: string;
  pago_por: string;
  data: string;
}

interface Nomes {
  eu: string;
  noivo: string;
}

interface FormState {
  descricao: string;
  valor: string;
  categoria: string;
  pago_por: string;
  data: string;
}

const fullInput: CSSProperties = { background:"#0F1B2D", border:"1px solid #1C3A55", color:"#E8F4F8", borderRadius:10, padding:"12px 14px", fontSize:15, width:"100%", boxSizing:"border-box" };
const lblStyle: CSSProperties = { display:"block", fontSize:12, color:"#8BAFC8", marginBottom:6, letterSpacing:0.5 };
const navBtn: CSSProperties = { background:"#1C2E42", border:"none", color:"#E8F4F8", borderRadius:8, width:32, height:32, fontSize:18, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" };
const acaoBtn: CSSProperties = { background:"none", border:"none", cursor:"pointer", fontSize:14, padding:"2px 4px" };

export default function App() {
  const [mesSel, setMesSel] = useState(hoje.getMonth());
  const [anoSel, setAnoSel] = useState(hoje.getFullYear());
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [nomes, setNomes] = useState<Nomes>({ eu: "Eu", noivo: "Noivo(a)" });
  const [editarNomes, setEditarNomes] = useState(false);
  const [nomesTemp, setNomesTemp] = useState<Nomes>({ eu: "Eu", noivo: "Noivo(a)" });
  const [aba, setAba] = useState("lista");
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState<FormState>({ descricao:"", valor:"", categoria:"Alimentação", pago_por:"eu", data: hoje.toISOString().slice(0,10) });

  const mesId = `${anoSel}-${String(mesSel + 1).padStart(2,"0")}`;

  useEffect(() => {
    const col = collection(db, "meses", mesId, "gastos");
    const unsub = onSnapshot(col, snap => {
      setGastos(snap.docs.map(d => ({ id: d.id, ...d.data() } as Gasto)));
    });
    return () => unsub();
  }, [mesId]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "config", "nomes"), snap => {
      if (snap.exists()) {
        const data = snap.data() as Nomes;
        setNomes(data);
        setNomesTemp(data);
      }
    });
    return () => unsub();
  }, []);

  const salvarNomes = async () => {
    await setDoc(doc(db, "config", "nomes"), nomesTemp);
    setEditarNomes(false);
  };

  const abrirModal = (gasto: Gasto | null = null) => {
    if (gasto) {
      setEditando(gasto.id);
      setForm({ descricao: gasto.descricao, valor: String(gasto.valor), categoria: gasto.categoria, pago_por: gasto.pago_por, data: gasto.data });
    } else {
      setEditando(null);
      setForm({ descricao:"", valor:"", categoria:"Alimentação", pago_por:"eu", data: hoje.toISOString().slice(0,10) });
    }
    setModal(true);
  };

  const salvarForm = async () => {
    if (!form.descricao || !form.valor || isNaN(parseFloat(form.valor))) return;
    setSalvando(true);
    const id = editando || String(Date.now());
    const item: Omit<Gasto, "id"> = {
      descricao: form.descricao,
      valor: parseFloat(form.valor.replace(",",".")),
      categoria: form.categoria,
      pago_por: form.pago_por,
      data: form.data,
    };
    await setDoc(doc(db, "meses", mesId, "gastos", id), item);
    setSalvando(false);
    setModal(false);
  };

  const excluir = async (id: string) => {
    await deleteDoc(doc(db, "meses", mesId, "gastos", id));
  };

  const mudarMes = (d: number) => {
    let nm = mesSel + d, na = anoSel;
    if (nm < 0) { nm = 11; na--; }
    if (nm > 11) { nm = 0; na++; }
    setMesSel(nm); setAnoSel(na);
  };

  const totalEu = gastos.reduce((s, g) => g.pago_por === "eu" ? s + g.valor : s, 0);
  const totalNoivo = gastos.reduce((s, g) => g.pago_por === "noivo" ? s + g.valor : s, 0);
  const total = totalEu + totalNoivo;
  const saldoEu = totalEu - total / 2;
  const pctEu = total > 0 ? (totalEu / total) * 100 : 50;

  const porCategoria = CATEGORIAS.map(cat => ({
    name: cat,
    valor: gastos.filter(g => g.categoria === cat).reduce((s, g) => s + g.valor, 0)
  })).filter(c => c.valor > 0);

  const porPessoa = [
    { name: nomes.eu, valor: totalEu },
    { name: nomes.noivo, valor: totalNoivo },
  ];

  const gastoOrdenado = [...gastos].sort((a, b) => b.data.localeCompare(a.data));

  return (
    <div style={{ minHeight:"100vh", background:"#0F1B2D", color:"#E8F4F8", fontFamily:"'Inter',system-ui,sans-serif", paddingBottom:60 }}>
      <div style={{ background:"#0F1B2D", borderBottom:"1px solid #1C3A55", padding:"18px 20px 0" }}>
        <div style={{ maxWidth:680, margin:"0 auto" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
            <div>
              <div style={{ fontSize:11, letterSpacing:3, color:"#4ECDC4", textTransform:"uppercase", marginBottom:2 }}>🔴 ao vivo</div>
              {editarNomes ? (
                <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
                  <input value={nomesTemp.eu} onChange={e => setNomesTemp(n => ({ ...n, eu: e.target.value }))} style={{ background:"#0F1B2D", border:"1px solid #1C3A55", color:"#E8F4F8", borderRadius:8, padding:"6px 10px", fontSize:14, width:110 }} placeholder="Seu nome" />
                  <span style={{ color:"#4ECDC4" }}>+</span>
                  <input value={nomesTemp.noivo} onChange={e => setNomesTemp(n => ({ ...n, noivo: e.target.value }))} style={{ background:"#0F1B2D", border:"1px solid #1C3A55", color:"#E8F4F8", borderRadius:8, padding:"6px 10px", fontSize:14, width:110 }} placeholder="Nome do(a) noivo(a)" />
                  <button onClick={salvarNomes} style={{ background:"#4ECDC4", border:"none", color:"#0F1B2D", borderRadius:8, padding:"6px 12px", fontWeight:700, cursor:"pointer" }}>✓</button>
                  <button onClick={() => setEditarNomes(false)} style={{ background:"none", border:"1px solid #1C3A55", color:"#8BAFC8", borderRadius:8, padding:"6px 10px", cursor:"pointer" }}>✕</button>
                </div>
              ) : (
                <h1 style={{ margin:0, fontSize:22, fontWeight:700, cursor:"pointer" }} onClick={() => { setNomesTemp(nomes); setEditarNomes(true); }}>
                  <span style={{ color:"#FFFFFF", fontWeight:700 }}>{nomes.eu}</span> <span style={{ color:"#4ECDC4" }}>+</span> <span style={{ color:"#FFFFFF", fontWeight:700 }}>{nomes.noivo}</span>
                </h1>
              )}
            </div>
            <button onClick={() => abrirModal()} style={{ background:"#4ECDC4", color:"#0F1B2D", border:"none", borderRadius:10, padding:"10px 18px", fontWeight:700, fontSize:15, cursor:"pointer" }}>
              + Gasto
            </button>
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:16 }}>
            <button onClick={() => mudarMes(-1)} style={navBtn}>‹</button>
            <span style={{ fontWeight:600, fontSize:16, minWidth:100, textAlign:"center" }}>{MESES[mesSel]} {anoSel}</span>
            <button onClick={() => mudarMes(1)} style={navBtn}>›</button>
          </div>

          {total > 0 && (
            <div style={{ marginBottom:16 }}>
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:5, color:"#8BAFC8" }}>
                <span>{nomes.eu} — {fmt(totalEu)} ({pctEu.toFixed(0)}%)</span>
                <span>{nomes.noivo} — {fmt(totalNoivo)} ({(100 - pctEu).toFixed(0)}%)</span>
              </div>
              <div style={{ height:10, borderRadius:99, background:"#1C3A55", overflow:"hidden" }}>
                <div style={{ height:"100%", width:`${pctEu}%`, background:"linear-gradient(90deg,#4ECDC4,#A78BFA)", borderRadius:99, transition:"width 0.6s cubic-bezier(.4,0,.2,1)" }} />
              </div>
              <div style={{ textAlign:"center", marginTop:8, fontSize:13, color: Math.abs(saldoEu) < 1 ? "#4ECDC4" : "#FFD93D" }}>
                {Math.abs(saldoEu) < 1
                  ? "⚖️ Divisão equilibrada!"
                  : saldoEu > 0
                    ? `${nomes.noivo} deve ${fmt(Math.abs(saldoEu))} a ${nomes.eu}`
                    : `${nomes.eu} deve ${fmt(Math.abs(saldoEu))} a ${nomes.noivo}`
                }
              </div>
            </div>
          )}

          <div style={{ display:"flex", borderBottom:"2px solid #1C3A55" }}>
            {([["lista","📋 Gastos"],["graficos","📊 Gráficos"]] as [string,string][]).map(([k, l]) => (
              <button key={k} onClick={() => setAba(k)} style={{ background:"none", border:"none", color: aba === k ? "#4ECDC4" : "#8BAFC8", fontWeight: aba === k ? 700 : 400, fontSize:14, padding:"8px 18px", cursor:"pointer", borderBottom: aba === k ? "2px solid #4ECDC4" : "2px solid transparent", marginBottom:-2 }}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth:680, margin:"0 auto", padding:"20px 16px" }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:20 }}>
          {[
            { label:"Total", valor: fmt(total), cor:"#E8F4F8" },
            { label: nomes.eu, valor: fmt(totalEu), cor:"#4ECDC4" },
            { label: nomes.noivo, valor: fmt(totalNoivo), cor:"#A78BFA" },
          ].map(c => (
            <div key={c.label} style={{ background:"#1C2E42", borderRadius:12, padding:"14px 12px", textAlign:"center" }}>
              <div style={{ fontSize:11, color:"#8BAFC8", marginBottom:4, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{c.label}</div>
              <div style={{ fontSize:14, fontWeight:700, color:c.cor }}>{c.valor}</div>
            </div>
          ))}
        </div>

        {aba === "lista" && (
          <div>
            {gastoOrdenado.length === 0 ? (
              <div style={{ textAlign:"center", color:"#8BAFC8", marginTop:60 }}>
                <div style={{ fontSize:40, marginBottom:12 }}>🏠</div>
                <div>Nenhum gasto em {MESES[mesSel]}.</div>
                <div style={{ fontSize:13, marginTop:4 }}>Toque em "+ Gasto" para começar.</div>
              </div>
            ) : gastoOrdenado.map(g => (
              <div key={g.id} style={{ background:"#1C2E42", borderRadius:12, padding:"14px 16px", marginBottom:10, display:"flex", alignItems:"center", gap:12 }}>
                <div style={{ width:36, height:36, borderRadius:99, background: g.pago_por === "eu" ? "#163D3A" : "#201635", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>
                  {CATEGORIAS_ICON[g.categoria] || "💰"}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontWeight:600, fontSize:15, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{g.descricao}</div>
                  <div style={{ fontSize:12, color:"#8BAFC8", marginTop:2 }}>
                    {g.categoria} · {g.data.slice(8)}/{g.data.slice(5,7)} · <span style={{ color: g.pago_por === "eu" ? "#4ECDC4" : "#A78BFA" }}>{g.pago_por === "eu" ? nomes.eu : nomes.noivo}</span>
                  </div>
                </div>
                <div style={{ textAlign:"right", flexShrink:0 }}>
                  <div style={{ fontWeight:700, fontSize:16 }}>{fmt(g.valor)}</div>
                  <div style={{ display:"flex", gap:6, marginTop:4, justifyContent:"flex-end" }}>
                    <button onClick={() => abrirModal(g)} style={acaoBtn}>✏️</button>
                    <button onClick={() => excluir(g.id)} style={{ ...acaoBtn, color:"#FF6B6B" }}>🗑</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {aba === "graficos" && (
          <div>
            {total === 0 ? (
              <div style={{ textAlign:"center", color:"#8BAFC8", marginTop:60 }}>
                <div style={{ fontSize:40, marginBottom:12 }}>📊</div>
                <div>Adicione gastos para ver os gráficos.</div>
              </div>
            ) : (
              <>
                <div style={{ background:"#1C2E42", borderRadius:14, padding:20, marginBottom:16 }}>
                  <div style={{ fontSize:13, color:"#8BAFC8", marginBottom:12, fontWeight:600 }}>Divisão por pessoa</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={porPessoa} dataKey="valor" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`} labelLine={false}>
                        <Cell fill="#4ECDC4" />
                        <Cell fill="#A78BFA" />
                      </Pie>
                      <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ background:"#1C2E42", border:"1px solid #1C3A55", color:"#E8F4F8", borderRadius:8 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ background:"#1C2E42", borderRadius:14, padding:20, marginBottom:16 }}>
                  <div style={{ fontSize:13, color:"#8BAFC8", marginBottom:12, fontWeight:600 }}>Gastos por categoria</div>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={porCategoria} layout="vertical" margin={{ left:10, right:20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1C3A55" />
                      <XAxis type="number" tick={{ fill:"#8BAFC8", fontSize:11 }} tickFormatter={(v: number) => `R$${v}`} />
                      <YAxis type="category" dataKey="name" tick={{ fill:"#E8F4F8", fontSize:12 }} width={90} />
                      <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ background:"#1C2E42", border:"1px solid #1C3A55", color:"#E8F4F8", borderRadius:8 }} />
                      <Bar dataKey="valor" radius={[0, 6, 6, 0]}>
                        {porCategoria.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {modal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.7)", display:"flex", alignItems:"flex-end", justifyContent:"center", zIndex:100 }} onClick={e => { if (e.target === e.currentTarget) setModal(false); }}>
          <div style={{ background:"#1C2E42", borderRadius:"20px 20px 0 0", padding:24, width:"100%", maxWidth:680, boxSizing:"border-box" }}>
            <div style={{ fontWeight:700, fontSize:18, marginBottom:20 }}>{editando ? "Editar gasto" : "Novo gasto"}</div>
            <div style={{ display:"grid", gap:14 }}>
              <div>
                <label style={lblStyle}>Descrição</label>
                <input value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} placeholder="Ex: Supermercado" style={fullInput} />
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
                <div>
                  <label style={lblStyle}>Valor (R$)</label>
                  <input value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} placeholder="0,00" type="number" style={fullInput} />
                </div>
                <div>
                  <label style={lblStyle}>Data</label>
                  <input value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} type="date" style={fullInput} />
                </div>
              </div>
              <div>
                <label style={lblStyle}>Categoria</label>
                <select value={form.categoria} onChange={e => setForm(f => ({ ...f, categoria: e.target.value }))} style={fullInput}>
                  {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={lblStyle}>Quem pagou?</label>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                  {([["eu", nomes.eu, "#4ECDC4"], ["noivo", nomes.noivo, "#A78BFA"]] as [string, string, string][]).map(([v, l, cor]) => (
                    <button key={v} onClick={() => setForm(f => ({ ...f, pago_por: v }))} style={{ background: form.pago_por === v ? cor + "22" : "#0F1B2D", border:`2px solid ${form.pago_por === v ? cor : "#1C3A55"}`, color: form.pago_por === v ? cor : "#8BAFC8", borderRadius:10, padding:"12px 8px", fontWeight:600, cursor:"pointer", fontSize:14 }}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginTop:24 }}>
              <button onClick={() => setModal(false)} style={{ background:"#0F1B2D", border:"1px solid #1C3A55", color:"#8BAFC8", borderRadius:10, padding:14, cursor:"pointer", fontWeight:600 }}>Cancelar</button>
              <button onClick={salvarForm} disabled={salvando} style={{ background:"#4ECDC4", color:"#0F1B2D", border:"none", borderRadius:10, padding:14, fontWeight:700, fontSize:15, cursor:"pointer", opacity: salvando ? 0.7 : 1 }}>
                {salvando ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
