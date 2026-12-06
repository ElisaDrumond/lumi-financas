'use client';
import MoneyInput from './MoneyInput';
import FinancialSummary from './FinancialSummary';
import PlanningWorkspace from './PlanningWorkspace';
import MonthTimeline from './MonthTimeline';
import ObligationPlanEditor from './ObligationPlanEditor';
import MonthClosing from './MonthClosing';
import MonthlyBudgets from './MonthlyBudgets';
import CardInvoices from './CardInvoices';
import ExpenseCategoryChart from './ExpenseCategoryChart';
import CategoryLabel from './CategoryLabel';
import MonthPicker from './MonthPicker';
import SortSelector from './SortSelector';
import {sortRecords,type SortKey} from '@/lib/sort';
import {useConfirm} from './ConfirmDialog';
import {planningSummary,carryoverItems,expenseByCategory,sameAccount,FinanceData,type CarryoverItem} from '@/lib/finance';
import {scheduledObligations,unplannedObligations,obligations,obligationPlan} from '@/lib/obligation-plans';
import {useMemo,useState} from 'react';
import {Plus,Check,Edit2,Pause,Play,OctagonX,CalendarClock,RefreshCw,ChevronRight,Wallet,CreditCard,ReceiptText,CalendarDays,PieChart,CalendarCheck,History} from 'lucide-react';
type Row=Record<string,any>;
type Props={data:FinanceData&{accounts:Row[],categories:Row[],recurrings:Row[],occurrences:Row[],payments:Row[],invoicePayments:Row[],obligationPlans:Row[],transactions:Row[],installments:Row[],purchases:Row[],monthClosures:Row[],monthClosureAccounts:Row[],monthClosurePending:Row[],monthClosureBudgets:Row[],categoryBudgets:Row[],categoryBudgetMonths:Row[],budgetLabels:Row[]},refresh:(period?:string)=>Promise<void>};
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((n||0)/100);
const iso=()=>new Date().toLocaleDateString('en-CA');
const toCents=(v:string)=>Math.round(Number(v.replace(',','.'))*100);
export default function Planning({data,refresh}:Props){
 const confirm=useConfirm();
 const [account,setAccount]=useState('');
 const [typeFilter,setTypeFilter]=useState<'all'|'income'|'expense'>('all');
 const [period,setPeriod]=useState(iso().slice(0,7));
 const changePeriod=(nextPeriod:string)=>{setPeriod(nextPeriod);refresh(nextPeriod).catch(()=>setErr('Falha ao carregar o mês.'));};
 const [sorts,setSorts]=useState<Record<string,SortKey>>({carryover:'date-asc',receipts:'date-asc',occurrences:'date-asc',installments:'date-asc',oneoffs:'date-asc',recurrings:'name-asc'});
 const sortValue=(section:string)=>sorts[section]||'date-asc';
 const changeSort=(section:string,value:SortKey)=>setSorts(prev=>({...prev,[section]:value}));
 const sorted=<T,>(rows:T[],section:string,field:{date:(x:T)=>string;name:(x:T)=>string;amount:(x:T)=>number})=>sortRecords(rows,sortValue(section),field);
 const sectionSort=(section:string)=> <SortSelector value={sortValue(section)} onChange={v=>changeSort(section,v)}/>;
 const sectionTitle=(title:string,count:number)=> <summary className="planning-fold-head"><span className="planning-fold-toggle"><ChevronRight size={17}/></span><strong>{title}</strong><span className="pill">{count}</span></summary>;
 const [dialog,setDialog]=useState<'new'|'edit'|'pay'|'rule'|'oneoff'|'definition'|'carryover'|null>(null);
 const [selected,setSelected]=useState<Row|null>(null);
 const [form,setForm]=useState<Row>({});
 const [err,setErr]=useState(''),[busy,setBusy]=useState(false);
 const change=(name:string,value:unknown)=>setForm(old=>({...old,[name]:value}));
 const launch=(mode:'new'|'edit'|'pay'|'rule',row?:Row)=>{
  setDialog(mode);setSelected(row||null);setErr('');
  setForm(mode==='new'?{description:'',type:'expense',behavior:'variable',amount_cents:'',due_day:10,start_on:iso().slice(0,7),account_id:'',category_id:''}:
   mode==='pay'?{amount_cents:row?String((row.amount_cents-row.paid_cents)/100):'',paid_on:iso(),account_id:row?.account_id,settled:true,request_key:crypto.randomUUID()}:
   {amount_cents:String((row?.amount_cents||0)/100),due_day:row?.due_on?Number(row.due_on.slice(-2)):10,due_on:row?.due_on,scope:'future'});
 };
 const launchDefinition=(row:Row)=>{
  setDialog('definition');setSelected(row);setErr('');
  setForm({description:row.description,type:row.type,behavior:row.behavior,amount_cents:String(row.amount_cents/100),
   account_id:String(row.account_id),category_id:row.category_id?String(row.category_id):'',
   budget_label_name:data.budgetLabels.find(l=>Number(l.id)===Number(row.budget_label_id))?.name||'',
   start_on:row.start_on.slice(0,7),end_on:row.end_on??'',due_day:row.due_day});
 };
 const launchCarryover=(row:CarryoverItem)=>{setDialog('carryover');setSelected(row);setErr('');setForm({amount_cents:String(row.remaining_cents/100),account_id:row.account_id??'',paid_on:iso(),settled:true,request_key:crypto.randomUUID()});};
 const launchOneOff=(row:Row)=>{const paid=(data.transactionPayments??[]).filter(p=>p.transaction_id===row.id).reduce((s,p)=>s+p.amount_cents,0);launchCarryover({key:'transaction-'+row.id,kind:'transaction',id:row.id,description:row.description,type:row.type,goal:false,due_on:row.date,account_id:row.account_id,account_name:row.account_name,amount_cents:row.amount_cents,paid_cents:paid,remaining_cents:Math.max(0,row.amount_cents-paid)});};
 const send=async(entity:string,values:Row,propagate=false)=>{setBusy(true);setErr('');try{const r=await fetch('/api/'+entity,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});const result=await r.json();if(!r.ok)throw Error(result.error||'Erro ao salvar.');await refresh(period);setDialog(null);}catch(e){setErr(e instanceof Error?e.message:'Erro inesperado.');if(propagate)throw e}finally{setBusy(false)}};
 const save=(e:React.FormEvent)=>{e.preventDefault();if(dialog==='new')send('recurrings',{...form,amount_cents:toCents(form.amount_cents)});
 else if(dialog==='definition')send('recurring-definition-edit',{...form,id:selected?.id,amount_cents:toCents(form.amount_cents),due_day:Number(form.due_day)});
 else if(dialog==='edit')send('occurrence-edit',{id:selected?.id,amount_cents:toCents(form.amount_cents),due_on:form.due_on});
 else if(dialog==='rule')send('recurring-edit',{id:selected?.recurring_id,amount_cents:toCents(form.amount_cents),due_day:Number(form.due_day),scope:form.scope,period});
 else if(dialog==='pay'&&selected?.goal_id)send('goal-contribution',{id:selected.goal_id,occurrence_id:selected.id,amount_cents:toCents(form.amount_cents),account_id:form.account_id,moved_on:form.paid_on,request_key:form.request_key});
 else if(dialog==='carryover'&&selected?.goal_id)send('goal-contribution',{id:selected.goal_id,occurrence_id:selected.id,amount_cents:toCents(form.amount_cents),account_id:form.account_id,moved_on:form.paid_on,request_key:form.request_key});
 else if(dialog==='carryover'&&selected?.kind==='transaction')send('transaction-payment',{id:selected.id,amount_cents:toCents(form.amount_cents),account_id:form.account_id,paid_on:form.paid_on,settled:!!form.settled});
 else if(dialog==='carryover')send('record-payment',{kind:selected?.kind==='installment'?'installment':'occurrence',id:selected?.id,amount_cents:toCents(form.amount_cents),account_id:form.account_id,paid_on:form.paid_on,settled:!!form.settled});
 else if(dialog==='oneoff')send('transaction-complete',{id:selected?.id,actual_cents:toCents(form.actual_cents),completed_on:form.completed_on});
 else if(dialog==='pay')send('record-payment',{kind:'occurrence',id:selected?.id,amount_cents:toCents(form.amount_cents),account_id:form.account_id,paid_on:form.paid_on,settled:!!form.settled});};
 const typeMatches=(r:Row)=>typeFilter==='all'||r.type===typeFilter;
 const items=useMemo(()=>data.occurrences.filter(x=>x.period===period&&sameAccount(x,account)&&typeMatches(x)),[data.occurrences,period,account,typeFilter]);
 const recurrings=useMemo(()=>data.recurrings.filter(r=>sameAccount(r,account)&&typeMatches(r)),[data.recurrings,account,typeFilter]);
 const plannedOneOffs=useMemo(()=>data.transactions.filter(t=>t.status==='planned'&&t.date.startsWith(period)&&sameAccount(t,account)&&typeMatches(t)),[data.transactions,period,account,typeFilter]);
 const categoryOf=(id:unknown)=>data.categories.find(c=>Number(c.id)===Number(id));
 const tag=(id:unknown)=>{const c=categoryOf(id);return <CategoryLabel name={c?.name} color={c?.color}/>};
 const expenseChart=useMemo(()=>expenseByCategory(data,period,account),[data,period,account]);
 const sums=useMemo(()=>planningSummary(data,period,account),[data,period,account]);
 const overdue=useMemo(()=>carryoverItems(data,period,account),[data,period,account]);
 const scheduled=useMemo(()=>scheduledObligations(data,period,account).filter(x=>typeFilter==='all'||x.type===typeFilter),[data,period,account,typeFilter]);
 const backlog=useMemo(()=>unplannedObligations(data,period,account).filter(x=>x.status==='archived'||x.status==='unscheduled').filter(x=>typeFilter==='all'||x.type===typeFilter),[data,period,account,typeFilter]);
 const missed=useMemo(()=>obligations(data).filter(x=>x.status==='scheduled'&&!!x.target_period&&x.target_period<period&&(account===''||Number(x.account_id)===Number(account))&&(typeFilter==='all'||x.type===typeFilter)),[data,period,account,typeFilter]);
 const carried=useMemo(()=>overdue.filter(x=>x.type==='expense'&&typeMatches(x)&&!obligationPlan(data,x.kind,x.id)),[overdue,data,typeFilter]);
 const overdueReceipts=useMemo(()=>overdue.filter(x=>x.type==='income'&&typeMatches(x)&&!obligationPlan(data,x.kind,x.id)),[overdue,data,typeFilter]);
 const installments=useMemo(()=>typeFilter==='income'?[]:data.installments.filter(i=>i.method!=='card'&&i.due_on.startsWith(period)&& (account===''||Number(i.account_id??data.cards?.find(c=>c.id===i.card_id)?.account_id??data.payments.find(p=>p.installment_id===i.id)?.account_id)===Number(account))),[data,period,account,typeFilter]);
 const installmentPayment=(i:Row)=>data.payments.filter(p=>p.installment_id===i.id).reduce((sum,p)=>sum+p.amount_cents,0);
 const installmentOwner=(i:Row)=>i.account_id??data.cards?.find(c=>c.id===i.card_id)?.account_id??data.payments.find(p=>p.installment_id===i.id)?.account_id??null;
 const launchInstallment=(i:Row)=>{const owner=installmentOwner(i);const paid=installmentPayment(i);launchCarryover({key:'installment-'+i.id,kind:'installment',id:i.id,description:i.description+' — '+i.number+'ª parcela',type:'expense',goal:false,due_on:i.due_on,account_id:owner,account_name:data.accounts.find(a=>a.id===owner)?.name||'Selecione a conta',amount_cents:i.amount_cents,paid_cents:paid,remaining_cents:Math.max(0,i.amount_cents-paid)});};
 const field=(title:string,child:React.ReactNode)=><div className="field"><label>{title}</label>{child}</div>;
 const text=(key:string,type='text')=>type==='money'?<MoneyInput value={form[key]??''} onValueChange={v=>change(key,v)} required/>:<input type={type} required value={form[key]??''} onChange={e=>change(key,e.target.value)} step={type==='number'?'0.01':undefined}/>;
 const select=(key:string,choices:{value:string|number,label:string}[])=><select required value={form[key]??''} onChange={e=>change(key,e.target.value)}><option value="">Selecione</option>{choices.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>;
 const opts=(rows:Row[])=>rows.map(r=>({value:r.id,label:r.name}));
 const isIncome=(r:Row|null|undefined)=>r?.type==='income'&&!r?.goal_id;
 const isGoal=(r:Row|null|undefined)=>!!r?.goal_id;
 const actionLabel=(r:Row)=>isGoal(r)?'Aportar':isIncome(r)?'Receber':'Pagar';
 const status=(r:Row)=>r.status==='paid'?(isGoal(r)?'Aportado':isIncome(r)?'Recebido':'Pago'):r.status==='partial'?(isIncome(r)?'Recebido parcialmente':'Pago parcialmente'):r.status==='cancelled'?'Ignorado':r.due_on<iso()?'Atrasado':'Previsto';
 return <>
  <section className="panel glass full lumi-planning-shell">{err&&!dialog&&<p className="error" role="alert">{err}</p>}<div className="panel-header"><div><h3>Planejamento mensal</h3><p>Previsões, pagamentos e recebimentos sem perder o histórico.</p></div><button className="primary-btn" onClick={()=>launch('new')}><Plus size={16}/> Nova recorrência</button></div>
   <div className="planning-toolbar"><label>Mês de referência <MonthPicker value={period} onChange={changePeriod}/></label><label>Conta <select aria-label="Filtrar conta" value={account} onChange={e=>setAccount(e.target.value)}><option value="">Todas as contas</option>{data.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><div className="finance-type-filter" role="group" aria-label="Filtrar receitas e despesas do planejamento">{(['all','income','expense'] as const).map(kind=><button key={kind} type="button" aria-pressed={typeFilter===kind} className={typeFilter===kind?'active':''} onClick={()=>setTypeFilter(kind)}>{kind==='all'?'Todos':kind==='income'?'Receitas':'Despesas'}</button>)}</div><span className="pill">{items.length} ocorrências neste mês</span></div>
   <FinancialSummary summary={sums}/>
   <PlanningWorkspace
    widgets={[
{
 id:'scheduled',title:'Reprogramadas',description:'Contas e receitas trazidas de outros meses',icon:CalendarClock,count:scheduled.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Valores previstos para {period.slice(5)}/{period.slice(0,4)}, com vencimento original preservado. Não são pagamentos realizados.</p>
     {scheduled.length?<div className="carryover-list">{scheduled.map(item=><div className="carryover-row" key={item.kind+'-'+item.id}><div className="carryover-info"><strong>{item.description}</strong><small>{item.type==='income'?'A receber':'A pagar'} · Vencimento original: {new Date(item.due_on+'T12:00:00').toLocaleDateString('pt-BR')} · Previsto para {period.slice(5)}/{period.slice(0,4)}</small></div><div className="carryover-side"><strong>{money(item.remaining_cents)}</strong><span className="status pending">Reprogramada</span><ObligationPlanEditor key={item.kind+'-'+item.id+'-'+item.target_period} item={item} period={period} refresh={refresh}/>{item.kind!=='invoice'&&!(item.kind==='occurrence'&&data.occurrences.some(o=>Number(o.id)===item.id&&!!o.goal_id))&&<button type="button" className="small-btn" onClick={()=>{const kind=item.kind;if(kind==='invoice')return;launchCarryover({...item,kind,key:kind+'-'+item.id,goal:false,account_name:data.accounts.find(a=>Number(a.id)===Number(item.account_id))?.name??'Conta não definida',amount_cents:item.remaining_cents,paid_cents:0});}}><Check size={13}/>{item.type==='income'?'Receber':'Pagar'}</button>}</div></div>)}</div>:<p className="carryover-empty">Nenhuma pendência reprogramada para este mês.</p>}
    </div></>)
},
{
 id:'occurrences',title:'Contas do mês',description:'Ocorrências e pagamentos das recorrências',icon:RefreshCw,count:items.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Previsões geradas pelas recorrências. O lápis edita apenas este mês; o cadastro completo fica em Recorrências cadastradas.</p>
    {sectionSort('occurrences')}
    <div className="table-wrap"><table><thead><tr><th>Descrição</th><th>Vencimento / recebimento</th><th>Previsto</th><th>Realizado</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{sorted(items,'occurrences',{date:r=>r.due_on,name:r=>r.description,amount:r=>r.amount_cents}).map(r=><tr key={r.id}><td><strong>{r.description}</strong><small className="cell-sub">{r.goal_id?'Aporte para meta':r.type==='income'?'Receita':'Despesa'} · {r.behavior==='variable'?'Variável':'Fixa'} · {r.account_name}</small>{tag(r.category_id)}</td><td>{new Date(r.due_on+'T12:00:00').toLocaleDateString('pt-BR')}</td><td>{money(r.amount_cents)}</td><td>{money(r.paid_cents)}</td><td><span className={'status '+(r.status==='paid'?'paid':'pending')}>{status(r)}</span></td><td><div className="planning-actions">{r.status!=='paid'&&r.status!=='cancelled'&&<><button className="small-btn" onClick={()=>launch('pay',r)}><Check size={13}/> {actionLabel(r)}</button><button className="small-btn" onClick={()=>launch('edit',r)} title="Editar só este mês"><Edit2 size={13}/></button></>}{r.status==='pending'&&<button className="small-btn" title="Ignorar este mês" onClick={()=>confirm({title:'Ignorar este mês?',description:'Somente esta ocorrência será ignorada. Os outros meses da recorrência serão preservados.',confirmLabel:'Ignorar ocorrência',successMessage:'Ocorrência ignorada.',onConfirm:()=>send('occurrence-cancel',{id:r.id},true)})}><OctagonX size={13}/></button>}<button className="small-btn" title="Alterar valor-base para os próximos meses" onClick={()=>launch('rule',r)}><RefreshCw size={13}/></button></div></td></tr>)}</tbody></table>{!items.length&&<div className="empty">Nenhuma ocorrência neste mês.</div>}</div></div></>)
},
{
 id:'budgets',title:'Orçamentos',description:'Limites de mercado, casa, transporte e cuidados',icon:Wallet,initialSize:'full',initialExpanded:false,
 content:(<><MonthlyBudgets data={data} period={period} account="" refresh={refresh}/></>)
},
{
 id:'invoices',title:'Faturas dos cartões',description:'Pague e acompanhe suas faturas',icon:CreditCard,initialSize:'full',initialExpanded:false,
 content:(<><CardInvoices data={data} period={period} account={account} refresh={refresh}/></>)
},
{
 id:'installments',title:'Parcelas',description:'Boletos e outros parcelamentos',icon:ReceiptText,count:installments.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Parcelas de boleto com vencimento neste mês. Compras no cartão são agrupadas nas faturas automáticas, acima.</p>
    {sectionSort('installments')}
    <div className="table-wrap"><table><thead><tr><th>Compra / parcela</th><th>Vencimento</th><th>Previsto</th><th>Realizado</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{sorted(installments,'installments',{date:i=>i.due_on,name:i=>i.description,amount:i=>i.amount_cents}).map(i=>{const paid=installmentPayment(i),remaining=Math.max(0,i.amount_cents-paid),category=data.purchases.find(p=>p.id===i.purchase_id)?.category_id;return <tr key={i.id}><td><strong>{i.description}</strong><small className="cell-sub">{i.number}ª parcela · {i.method==='card'?'Cartão '+(i.card_name||''):'Boleto'}</small>{tag(category)}</td><td>{new Date(i.due_on+'T12:00:00').toLocaleDateString('pt-BR')}</td><td>{money(i.amount_cents)}</td><td>{money(paid|| (i.paid_on?i.amount_cents:0))}</td><td><span className={'status '+(i.paid_on?'paid':'pending')}>{i.paid_on?'Pago':paid?'Parcial':i.due_on<iso()?'Atrasado':'Previsto'}</span></td><td>{!i.paid_on&&remaining>0?<button className="small-btn" onClick={()=>launchInstallment(i)}><Check size={13}/> Pagar</button>:<span className="status paid">Quitada</span>}</td></tr>})}</tbody></table>{!installments.length&&<div className="empty">Nenhuma parcela com vencimento neste mês.</div>}</div></div></>)
},
{
 id:'oneoffs',title:'Transações avulsas',description:'Compromissos pontuais previstos',icon:CalendarDays,count:plannedOneOffs.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Receitas e despesas pontuais, como o 13º salário. Só movimentam o saldo após confirmação.</p>
    {sectionSort('oneoffs')}
    <div className="table-wrap"><table><thead><tr><th>Descrição</th><th>Data prevista</th><th>Valor pendente</th><th>Tipo</th><th>Ações</th></tr></thead><tbody>{sorted(plannedOneOffs,'oneoffs',{date:t=>t.date,name:t=>t.description,amount:t=>t.amount_cents}).map(t=><tr key={t.id}><td><strong>{t.description}</strong><small className="cell-sub">{t.account_name}</small>{tag(t.category_id)}</td><td>{new Date(t.date+'T12:00:00').toLocaleDateString('pt-BR')}</td><td>{money(Math.max(0,t.amount_cents-(data.transactionPayments??[]).filter(p=>p.transaction_id===t.id).reduce((s,p)=>s+p.amount_cents,0)))}</td><td>{t.type==='income'?'Receita':'Despesa'}</td><td><button className="small-btn" onClick={()=>launchOneOff(t)}><Check size={13}/>{t.type==='income'?'Receber':'Pagar'}</button></td></tr>)}</tbody></table>{!plannedOneOffs.length&&<div className="empty">Nenhuma transação avulsa prevista neste mês.</div>}</div></div></>)
},
{
 id:'timeline',title:'Continuidade mensal',description:'Veja o mês anterior, o atual e o próximo',icon:CalendarClock,initialSize:'full',initialExpanded:false,
 content:(<><MonthTimeline period={period} todayPeriod={iso().slice(0,7)} closedPeriods={data.monthClosures.map(c=>String(c.period))} projectedCents={sums.projected} budgetAdditionalCents={sums.budgetAdditional??0} onChange={changePeriod}/></>)
},
{
 id:'categories',title:'Despesas por categoria',description:'Distribuição de gastos no mês',icon:PieChart,initialSize:'full',initialExpanded:false,
 content:(<><ExpenseCategoryChart items={expenseChart} period={period}/></>)
},
{
 id:'closing',title:'Conciliação e fechamento',description:'Confira os saldos reais e revise pendências',icon:CalendarCheck,initialSize:'full',initialExpanded:false,
 content:(<><MonthClosing period={period} refresh={refresh} closures={data.monthClosures||[]} closureAccounts={data.monthClosureAccounts||[]} closurePending={data.monthClosurePending||[]} closureBudgets={data.monthClosureBudgets||[]} obligationPlans={data.obligationPlans||[]}/></>)
},
{
 id:'carryover',title:'Pendências anteriores',description:'Obrigações antigas que ainda estão em aberto',icon:History,count:carried.length,initialSize:'half',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Despesas não quitadas de meses anteriores. Vencimento e competência originais preservados; os valores já compõem a projeção do mês em que venceram.</p>
    {carried.length>0&&sectionSort('carryover')}
    {carried.length>0?<div className="carryover-list">{sorted(carried,'carryover',{date:x=>x.due_on,name:x=>x.description,amount:x=>x.remaining_cents}).map(item=><div className="carryover-row" key={item.key}><div className="carryover-info"><strong>{item.description}</strong><small>{item.goal?'Aporte previsto':item.type==='income'?'Receita a receber':'Despesa a pagar'} · {item.account_name} · Vencimento original: {new Date(item.due_on+'T12:00:00').toLocaleDateString('pt-BR')}</small>{tag(item.kind==='occurrence'?data.occurrences.find(o=>o.id===item.id)?.category_id:item.kind==='transaction'?data.transactions.find(t=>t.id===item.id)?.category_id:data.purchases.find(p=>p.id===data.installments.find(i=>i.id===item.id)?.purchase_id)?.category_id)}{item.paid_cents>0&&<small>Já realizado: {money(item.paid_cents)} · Restante: {money(item.remaining_cents)}</small>}</div><div className="carryover-side"><strong>{money(item.remaining_cents)}</strong><span className="status pending">{item.paid_cents>0?'Parcial':'Pendente'}</span><button className="small-btn" onClick={()=>launchCarryover(item)}><Check size={13}/>{item.goal?'Aportar':item.type==='income'?'Receber':'Pagar'}</button></div></div>)}</div>:<p className="carryover-empty">Sem pendências anteriores. ✨</p>}</div></>)
},
{
 id:'receipts',title:'Recebimentos em atraso',description:'Valores que ainda precisam entrar',icon:CalendarDays,count:overdueReceipts.length,initialSize:'half',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Receitas previstas em meses anteriores que ainda não entraram. Continuam disponíveis para confirmação, mas não são somadas novamente às receitas do mês atual.</p>
    {overdueReceipts.length>0&&sectionSort('receipts')}
    {overdueReceipts.length>0?<div className="carryover-list">{sorted(overdueReceipts,'receipts',{date:x=>x.due_on,name:x=>x.description,amount:x=>x.remaining_cents}).map(item=><div className="carryover-row" key={item.key}><div className="carryover-info"><strong>{item.description}</strong><small>{item.account_name} · Previsto originalmente em {new Date(item.due_on+'T12:00:00').toLocaleDateString('pt-BR')}</small>{tag(item.kind==='occurrence'?data.occurrences.find(o=>o.id===item.id)?.category_id:data.transactions.find(t=>t.id===item.id)?.category_id)}{item.paid_cents>0&&<small>Já recebido: {money(item.paid_cents)}</small>}</div><div className="carryover-side"><strong>{money(item.remaining_cents)}</strong><span className="status pending">A receber</span><button className="small-btn" onClick={()=>launchCarryover(item)}><Check size={13}/> Receber</button></div></div>)}</div>:<p className="carryover-empty">Sem recebimentos atrasados. ✨</p>}</div></>)
},
...(missed.length>0?[{
 id:'missed',title:'Reprogramações atrasadas',description:'Previsões antigas ainda não cumpridas',icon:CalendarClock,count:missed.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">O mês previsto já passou. A obrigação continua registrada com o vencimento original e pode ser reprogramada novamente, sem virar uma cobrança duplicada.</p><div className="carryover-list">{missed.map(item=><div className="carryover-row" key={item.kind+'-'+item.id}><div className="carryover-info"><strong>{item.description}</strong><small>Vencimento original: {new Date(item.due_on+'T12:00:00').toLocaleDateString('pt-BR')} · Previsão não cumprida: {item.target_period}</small></div><div className="carryover-side"><strong>{money(item.remaining_cents)}</strong><ObligationPlanEditor key={item.kind+'-'+item.id+'-'+item.target_period} item={item} period={period} refresh={refresh}/></div></div>)}</div></div></>)
},]:[]),
...(backlog.length>0?[{
 id:'backlog',title:'Sem previsão ou arquivadas',description:'Histórico que não entra no mês',icon:History,count:backlog.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Essas obrigações continuam registradas, mas não entram nas previsões deste mês. Arquivar não significa pagar ou perdoar uma dívida.</p><div className="carryover-list">{backlog.map(item=><div className="carryover-row" key={item.kind+'-'+item.id}><div className="carryover-info"><strong>{item.description}</strong><small>Vencimento original {new Date(item.due_on+'T12:00:00').toLocaleDateString('pt-BR')} · {item.status==='archived'?'Arquivada':'Sem mês previsto'}</small></div><strong>{money(item.remaining_cents)}</strong><ObligationPlanEditor key={item.kind+'-'+item.id+'-'+item.status} item={item} period={period} refresh={refresh}/></div>)}</div></div></>)
},]:[]),
{
 id:'recurrings',title:'Recorrências cadastradas',description:'Gerencie as regras que geram contas mensais',icon:RefreshCw,count:recurrings.length,initialSize:'full',initialExpanded:false,
 content:(<><div className="planning-fold-body"><p className="footnote">Regras que geram as previsões mensais. É possível editar o cadastro inteiro enquanto não houver movimentações nem meses personalizados.</p>
    {sectionSort('recurrings')}
    <div className="purchase-list">{sorted(recurrings,'recurrings',{date:r=>r.start_on,name:r=>r.description,amount:r=>r.amount_cents}).map(r=><div className="purchase-item" key={r.id}><div><strong>{r.description}</strong><small>{r.type==='income'?'Receita':'Despesa'} · {r.behavior==='fixed'?'Fixa':'Variável'} · {money(r.amount_cents)} · {r.status==='active'?'Ativa':r.status==='paused'?'Pausada':'Encerrada'}</small>{tag(r.category_id)}</div><div className="planning-actions">{r.status!=='ended'&&<button className="small-btn" title="Editar cadastro da recorrência" onClick={()=>launchDefinition(r)}><Edit2 size={14}/> Editar</button>}{r.status!=='ended'&&<button className="small-btn" onClick={()=>send('recurring-status',{id:r.id,status:r.status==='active'?'paused':'active'})}>{r.status==='active'?<Pause size={14}/>:<Play size={14}/>}</button>}{r.status!=='ended'&&<button className="small-btn" onClick={()=>confirm({title:'Encerrar recorrência?',description:'Essa recorrência deixará de gerar novos lançamentos. Os registros anteriores serão preservados no histórico financeiro.',confirmLabel:'Encerrar recorrência',successMessage:'Recorrência encerrada. Histórico preservado.',onConfirm:()=>send('recurring-status',{id:r.id,status:'ended'},true)})}>Encerrar</button>}</div></div>)}</div></div></>)
},
{
 id:'goals',title:'Movimentações de metas',description:'Aportes e retiradas realizados neste mês',icon:Wallet,count:data.goalMovements.filter(m=>m.moved_on.startsWith(period)&&sameAccount(m,account)).length,initialSize:'half',initialExpanded:false,
 content:(<><div className="lumi-board-goal-list">{data.goalMovements.filter(m=>m.moved_on.startsWith(period)&&sameAccount(m,account)).map(m=><div className="list-item" key={m.id}><div className="list-detail"><b>{m.goal_name}</b><small>{m.account_name} · {m.moved_on} · {m.reversal_of?'Estorno':m.direction==='deposit'?'Aporte':'Retirada'}</small></div><strong>{money(m.amount_cents)}</strong></div>)}</div></>)
},
    ]}
    attention={[
     {id:'scheduled',title:'Contas reprogramadas',description:'Pendências previstas para este mês',count:scheduled.length,tone:'warning'},
     {id:'missed',title:'Reprogramações em atraso',description:'Previsões ainda não cumpridas',count:missed.length,tone:'warning'},
     {id:'carryover',title:'Pendências antigas',description:'Despesas sem reprogramação',count:carried.length,tone:'warning'},
     {id:'receipts',title:'Recebimentos em atraso',description:'Valores ainda não recebidos',count:overdueReceipts.length,tone:'info'}
    ]}
   />
   <p className="footnote">Lançamentos previstos não movimentam o saldo bancário. Registre o pagamento, o recebimento ou o aporte na data real, preservando o histórico.</p>
  </section>
  {dialog&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setDialog(null)}}><div className="modal glass"><div className="modal-head"><h2>{dialog==='new'?'Nova recorrência':dialog==='definition'?'Editar recorrência':dialog==='carryover'?(selected?.goal?'Registrar aporte':isIncome(selected)?'Registrar recebimento':'Registrar pagamento'):dialog==='oneoff'?(isIncome(selected)?'Confirmar recebimento avulso':'Confirmar pagamento avulso'):dialog==='pay'?(isGoal(selected)?'Registrar aporte':isIncome(selected)?'Registrar recebimento':'Registrar pagamento'):dialog==='edit'?'Editar somente este mês':'Alterar recorrência'}</h2><button className="close-btn" onClick={()=>setDialog(null)}>✕</button></div><form className="modal-form" onSubmit={save}>
   {(dialog==='new'||dialog==='definition')&&<>{field('Descrição',text('description'))}{field('Tipo',<select required value={form.type??'expense'} onChange={e=>setForm(old=>({...old,type:e.target.value,category_id:'',budget_label_name:''}))}><option value="income">Receita</option><option value="expense">Despesa</option></select>)}{field('Comportamento',select('behavior',[{value:'fixed',label:'Fixo'},{value:'variable',label:'Variável'}]))}{field('Valor-base (R$)',text('amount_cents','money'))}{field('Conta',select('account_id',opts(data.accounts)))}{field('Categoria (opcional)',<select value={form.category_id??''} onChange={e=>setForm(old=>({...old,category_id:e.target.value,budget_label_name:''}))}><option value="">Sem categoria</option>{data.categories.filter(c=>c.type===form.type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>)}{form.type==='expense'&&form.category_id&&field('Subcategoria (opcional — escolha ou escreva)',<><input list="recurring-budget-labels" maxLength={120} placeholder="Ex.: Hortifruti, Mercado, Delivery" value={form.budget_label_name??''} onChange={e=>change('budget_label_name',e.target.value)}/><datalist id="recurring-budget-labels">{data.budgetLabels.filter(l=>Number(l.category_id)===Number(form.category_id)).map(l=><option key={l.id} value={l.name}/>)}</datalist></>)}{field('A partir de qual mês esta recorrência deve aparecer?',<MonthPicker value={form.start_on||''} required onChange={value=>change('start_on',value)}/>)}{field(form.type==='income'?'Dia previsto do recebimento (1 a 31)':'Dia do vencimento (1 a 31)',<input type="number" min={1} max={31} value={form.due_day} onChange={e=>change('due_day',e.target.value)}/>)}{field('Data final (opcional)',<input type="date" value={form.end_on||''} onChange={e=>change('end_on',e.target.value)}/>)}</>}{(dialog==='new'||dialog==='definition')&&<p className="hint">A recorrência aparecerá a partir do mês escolhido, no dia de vencimento ou recebimento informado. Exemplo: dezembro de 2026 e dia 10 geram 10/12/2026, mesmo que você cadastre no dia 21.</p>}{dialog==='definition'&&<p className="hint">As previsões ainda não realizadas serão atualizadas de acordo com o cadastro corrigido. Caso exista histórico ou algum mês personalizado, a edição completa será bloqueada para preservar seus dados.</p>}
   {dialog==='edit'&&<>{field('Valor previsto deste mês (R$)',text('amount_cents','money'))}{field(isIncome(selected)?'Data prevista do recebimento':'Vencimento deste mês',text('due_on','date'))}<p className="hint">Esta edição não altera outros meses.</p></>}
   {dialog==='rule'&&<>{field('Novo valor-base (R$)',text('amount_cents','money'))}{field(isIncome(selected)?'Dia do recebimento':'Dia de vencimento',<input type="number" min={1} max={31} value={form.due_day} onChange={e=>change('due_day',e.target.value)}/>)}{field('Aplicar alterações',select('scope',[{value:'future',label:'Este mês e os próximos (sem pagamentos ou personalizações)'},{value:'all',label:'Todas as ocorrências não personalizadas e pendentes'}]))}</>}
   {dialog==='carryover'&&<><p className="hint">Referência: {selected?.description} · Vencimento original: {new Date((selected?.due_on||iso())+'T12:00:00').toLocaleDateString('pt-BR')} · Previsto: {money(selected?.amount_cents||0)} · Realizado: {money(selected?.paid_cents||0)}. A competência original será preservada.</p>{field(selected?.goal?'Valor aportado (R$)':isIncome(selected)?'Valor recebido (R$)':'Valor pago (R$)',text('amount_cents','money'))}{field(selected?.goal?'Data do aporte':isIncome(selected)?'Data do recebimento':'Data do pagamento',text('paid_on','date'))}{field(selected?.goal?'Conta de origem':isIncome(selected)?'Conta de recebimento':'Conta de pagamento',select('account_id',opts(data.accounts)))}{!selected?.goal&&<label className="check-label"><input type="checkbox" checked={!!form.settled} onChange={e=>change('settled',e.target.checked)}/> {isIncome(selected)?'Confirmar recebimento integral':'Quitar integralmente'} (desmarque para realizar pagamento parcial)</label>}</>}
   {dialog==='oneoff'&&<><p className="hint">Lançamento previsto: <strong>{selected?.description}</strong> · {money(selected?.amount_cents||0)}. Confirme o valor efetivamente {isIncome(selected)?'recebido':'pago'}.</p>{field(isIncome(selected)?'Valor recebido (R$)':'Valor pago (R$)',text('actual_cents','money'))}{field(isIncome(selected)?'Data do recebimento':'Data do pagamento',text('completed_on','date'))}</>}
   {dialog==='pay'&&<><p className="hint">Previsto: {money(selected?.amount_cents||0)} · {isGoal(selected)?'Já aportado':isIncome(selected)?'Já recebido':'Já pago'}: {money(selected?.paid_cents||0)}. {isGoal(selected)?'Informe o valor do aporte efetivamente realizado.':isIncome(selected)?'Informe o valor realmente recebido, incluindo eventuais diferenças em relação à previsão.':'Informe o valor realmente pago, incluindo juros, multa ou desconto.'}</p>{field(isGoal(selected)?'Valor do aporte (R$)':isIncome(selected)?'Valor recebido (R$)':'Valor pago (R$)',text('amount_cents','money'))}{field(isGoal(selected)?'Data do aporte':isIncome(selected)?'Data do recebimento':'Data do pagamento',text('paid_on','date'))}{field(isGoal(selected)?'Conta de origem':isIncome(selected)?'Conta de destino':'Conta de pagamento',select('account_id',opts(selected?.goal_id?data.accounts.filter(a=>a.id===selected.account_id):data.accounts)))}{!selected?.goal_id&&<label className="check-label"><input type="checkbox" checked={!!form.settled} onChange={e=>change('settled',e.target.checked)}/> {isIncome(selected)?'Confirmar recebimento integral (eventual diferença em relação à previsão será registrada)':'Quitar integralmente (a diferença será registrada como juros, multa ou desconto)'}</label>}</>}
   {err&&<div className="error">{err}</div>}<button className="primary-btn submit" disabled={busy}>{busy?'Salvando...':'Salvar'} <Check size={16}/></button>
  </form></div></div>}
 </>;
}
