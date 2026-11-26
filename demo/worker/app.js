function paymentSummary(record) {
  return record.paymentPlan?.length
    ? record.paymentPlan.filter(month=>month.status==='paid').length+'/'+record.paymentPlan.length+' ay ödendi'
    : paymentLabels[record.paymentStatus];
}
const $ = id => document.getElementById(id);
const brandColors = new Map([['FastDrama','#d65075'],['Yemek Market','#eb654c'],['Amore','#9564e2']]);
let registeredBrands = [...brandColors.keys()];
const brandName = entry => typeof entry==='string'?entry:entry.name;
const brandNames = () => [...new Set([...registeredBrands.map(brandName),...records.map(record=>record.brand)])];
const paymentLabels = {pending:'Ödeme bekliyor',half:'İlk yarı ödendi',paid:'Tamamı ödendi',cancelled:'İptal'};
function targetSummary(record) {
  if (record.type !== 'Aylık') return '';
  const targets = [];
  if (record.weeklyStories != null) targets.push('Haftada ' + record.weeklyStories + ' Story');
  if (record.monthlyStories != null) targets.push('Ayda ' + record.monthlyStories + ' Story');
  if (record.monthlyReels != null) targets.push('Ayda ' + record.monthlyReels + ' Reels');
  return targets.length ? '<small>Hedef · ' + targets.join(' · ') + '</small>' : '';
}
let records = [], brand = '', status = '', openId = null, ready = false, loading = false;
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Famagusta'}).format(new Date());
const safeUrl = value => /^https?:\/\//i.test(value || '') ? escape(value) : '';
const stamp = value => value ? value.split('-').reverse().join('.') : '—';
const dot = name => {
  const logo=registeredBrands.find(entry=>brandName(entry)===name)?.logo;
  return logo && /^(?:https:\/\/|data:image\/webp;base64,)/i.test(logo)
    ? '<img class="brand-logo" src="'+escape(logo)+'" alt="" referrerpolicy="no-referrer">'
    : '<i class="dot" style="--brand:'+(brandColors.get(name)||'#ac96ff')+'"></i>';
};
const published = record => record.items.filter(item => item.actual).length;
const overdue = record => record.items.filter(item => !item.actual && item.due && item.due < today()).length;
const dateOrder = record => record.items.filter(item => !item.actual && item.due).map(item => item.due).sort()[0] || '';
function render() {
  $('brands').innerHTML = '<small>Markalar</small>'+['',...brandNames()].map(name =>
    '<button data-brand="'+escape(name)+'" class="'+(brand===name?'active':'')+'" aria-pressed="'+(brand===name)+'">'+(name?dot(name):'▦')+' '+(escape(name)||'Tüm markalar')+'</button>').join('');
  if (!ready) return;
  renderFinance();
  const query = $('search').value.trim().toLocaleLowerCase('tr');
  const month = $('month').value;
  const filtered = records.filter(record => (!brand || record.brand===brand) && (!$('filter').value || record.type===$('filter').value) &&
    (!month || (record.start.slice(0,7)<=month && (record.end||record.start).slice(0,7)>=month)) &&
    (!query || (record.name+' '+record.handle).toLocaleLowerCase('tr').includes(query)));
  const allItems = filtered.flatMap(record=>record.items);
  const counts = [['','İş birliği',filtered.length],['waiting','Bekleyen paylaşım',allItems.filter(item=>!item.actual).length],
    ['late','Geciken paylaşım',filtered.reduce((sum,record)=>sum+overdue(record),0)],['done','Paylaşılan',allItems.filter(item=>item.actual).length]];
  $('metrics').innerHTML = counts.map(([key,label,count])=>'<button class="metric" data-status="'+key+'" aria-pressed="'+(status===key)+'"><small>'+label+'</small><b>'+count+'</b></button>').join('');
  const shown = filtered.filter(record => !status || (status==='late' && overdue(record)) ||
    (status==='done' && published(record)) || (status==='waiting' && published(record)<record.items.length));
  shown.sort((a,b)=>(dateOrder(a)||'9999').localeCompare(dateOrder(b)||'9999') || b.start.localeCompare(a.start));
  if (!shown.length) {
    $('list').innerHTML = records.length ? '<div class="empty"><h3>Bu filtrelerle eşleşen iş birliği yok</h3><button data-reset>Filtreleri temizle</button></div>' :
      '<div class="empty"><h3>Henüz iş birliği yok</h3></div>';
    return;
  }
  $('list').innerHTML = '<table class="table"><thead><tr><th>Influencer</th><th>Marka</th><th>Tür ve tarih</th><th>Paylaşım planı</th><th>Sıradaki paylaşım</th><th>Ödeme durumu</th><th></th></tr></thead><tbody>'+
    shown.map(record=>{
      const total=record.items.length, done=published(record), late=overdue(record), next=dateOrder(record);
      const story=record.items.filter(item=>item.kind==='Story').length;
      return '<tr><td><strong>'+escape(record.name)+'</strong><small>'+escape(record.handle)+'</small></td><td><span class="chip">'+dot(record.brand)+escape(record.brand)+
      '</span></td><td>'+escape(record.type)+'<small>'+stamp(record.start)+(record.end?' – '+stamp(record.end):'')+'</small></td><td><strong>'+done+'/'+total+'</strong>'+
      '<div class="track"><i style="width:'+(total?done/total*100:0)+'%"></i></div><small>'+story+' Story · '+(total-story)+' Reels</small>'+targetSummary(record)+'</td><td>'+
      (late?'<strong class="late">'+late+' gecikti</strong><small>'+stamp(next)+'</small>':next?stamp(next):total&&done===total?'<span class="ok">Tamamlandı</span>':'—')+
      '</td><td><span class="chip '+(record.paymentStatus==='paid'?'ok':'')+'">'+escape(paymentSummary(record))+'</span></td><td><button data-record="'+escape(record.id)+'">Detaylar</button></td></tr>';
    }).join('')+'</tbody></table>';
}
function link(value) {
  return safeUrl(value) ? '<a href="'+safeUrl(value)+'" target="_blank" rel="noopener noreferrer">Bağlantıyı aç ↗</a>' : '—';
}
function showDetails(record) {
  openId=record.id;
  $('dialogTitle').textContent=record.name;
  const values=[
    ['Instagram hesabı',escape(record.handle)],['Marka',escape(record.brand)],['İş birliği türü',escape(record.type)],
    ['Tarih',stamp(record.start)+(record.end?' – '+stamp(record.end):'')],['Ödeme durumu',escape(paymentSummary(record))],
    ['Ödeme / komisyon koşulu',escape(record.payment)],['Özel takip bağlantısı',link(record.tracking)],
    ['Haftalık Story hedefi',escape(record.weeklyStories)],['Aylık Story hedefi',escape(record.monthlyStories)],['Aylık Reels hedefi',escape(record.monthlyReels)],['Not',escape(record.notes)]
  ];
  if(record.paymentPlan?.length) values.push(['Aylık ödemeler',record.paymentPlan.map((month,index)=>escape((index+1)+'. ay · '+stamp(month.due)+' · '+(month.amount||'—')+' '+(record.paymentCurrency||'')+' · '+paymentLabels[month.status])).join('<br>')]);
  const info=values.map(([label,value])=>'<div'+(label==='Not'?' class="full"':'')+'><dt>'+label+'</dt><dd>'+(value||'—')+'</dd></div>').join('');
  const posts=record.items.map(item=>'<tr><td>'+escape(item.kind)+'</td><td>'+stamp(item.due)+'</td><td>'+stamp(item.actual)+'</td><td>'+link(item.url)+'</td><td>'+(item.content && /^[a-f0-9-]{36}$/.test(item.content.id)?'<a href="/api/content/'+item.content.id+'">'+escape(item.content.name)+'</a>':'—')+'</td></tr>').join('');
  $('details').innerHTML='<dl class="grid details">'+info+'</dl><h2>Paylaşım planı</h2>'+
    (posts?'<div class="scroll detailPosts"><table class="table"><thead><tr><th>Format</th><th>Planlanan tarih</th><th>Paylaşım tarihi</th><th>Bağlantı</th><th>İçerik</th></tr></thead><tbody>'+posts+'</tbody></table></div>':'<p>Henüz paylaşım eklenmedi.</p>');
  if (!$('dialog').open) $('dialog').showModal();
}
async function load() {
  if (loading) return;
  loading=true;
  try {
    const responses=await Promise.all(['/api/records','/api/brands'].map(path=>fetch(path,{cache:'no-store'})));
    if (responses.some(response=>!response.ok)) throw new Error();
    const [updated,updatedBrands]=await Promise.all(responses.map(response=>response.json()));
    if (ready && JSON.stringify(updated)===JSON.stringify(records) && JSON.stringify(updatedBrands)===JSON.stringify(registeredBrands)) {
      $('notice').textContent='';
      return;
    }
    records=updated;
    registeredBrands=updatedBrands;
    ready=true;
    $('notice').textContent='';
    render();
    if (openId) {
      const record=records.find(entry=>entry.id===openId);
      if (record) showDetails(record);
      else $('dialog').close();
    }
  } catch {
    $('notice').textContent=ready?'Son kayıtlar alınamadı. Ekrandaki bilgiler güncel olmayabilir.':'Kayıtlar yüklenemedi. Yenile düğmesiyle tekrar dene.';
    if (!ready) $('list').innerHTML='<div class="empty"><button data-retry>Yeniden yükle</button></div>';
  } finally {loading=false;}
}
$('dialog').addEventListener('close',()=>{openId=null;});
$('close').onclick=()=>$('dialog').close();
$('refresh').onclick=load;
$('brands').onclick=event=>{const button=event.target.closest('[data-brand]');if(button){brand=button.dataset.brand;status='';render();}};
$('metrics').onclick=event=>{const button=event.target.closest('[data-status]');if(button){status=button.dataset.status;render();}};
$('list').onclick=event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.hasAttribute('data-retry')) load();
  if(button.hasAttribute('data-reset')) {brand=status=$('filter').value=$('search').value=$('month').value='';render();}
  if(button.dataset.record) showDetails(records.find(record=>record.id===button.dataset.record));
};
$('search').oninput=render;
$('filter').onchange=$('month').onchange=render;
render();
load();
setInterval(load,30000);

function addMonths(value,count) {
  const [year,month,day]=value.split('-').map(Number);
  const date=new Date(Date.UTC(year,month-1+count,1));
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(last,day));
  return date.toISOString().slice(0,10);
}
function daysUntil(value) {
  return Math.round((Date.parse(value+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000);
}
function contractEnd(record) {
  return record.contractUntil || record.end || (record.paymentPlan?.length && record.start
    ? addMonths(record.start,record.paymentPlan.length) : '');
}
function renderFinance() {
  const setOptions=(id,values,label)=>{
    const selected=$(id).value;
    $(id).replaceChildren(new Option(label,''),...values.map(([value,name])=>new Option(name,value)));
    if(values.some(([value])=>value===selected)) $(id).value=selected;
  };
  setOptions('financeBrand',[...new Set(records.map(r=>r.brand))].map(name=>[name,name]),'Tüm markalar');
  setOptions('financePerson',records.map(r=>[r.id,r.name]),'Tüm influencerlar');
  const currency=r=>r.paymentCurrency?.trim().toUpperCase()||'Belirtilmedi';
  setOptions('financeCurrency',[...new Set(records.map(currency))].map(name=>[name,name]),'Tüm para birimleri');
  const chosen=records.filter(r=>(!$('financeBrand').value||r.brand===$('financeBrand').value) &&
    (!$('financePerson').value||r.id===$('financePerson').value) &&
    (!$('financeCurrency').value||currency(r)===$('financeCurrency').value));
  const month=$('financeMonth').value||today().slice(0,7);
  const rows=chosen.flatMap(record=>(record.paymentPlan||[]).map((payment,index)=>({record,payment,index})))
    .filter(({payment})=>!month||payment.due.slice(0,7)===month)
    .sort((a,b)=>a.payment.due.localeCompare(b.payment.due));
  const totals=new Map(),alerts=[];
  for(const {record,payment,index} of rows) {
    const unit=currency(record);
    const total=totals.get(unit)||{paid:0,remaining:0,cancelled:0,missing:0};
    if(payment.amount==='') total.missing++;
    const cents=Math.round(Number(payment.amount||0)*100);
    if(payment.status==='cancelled') {const paid=Math.round(Number(payment.paidAmount||0)*100);total.paid+=paid;total.cancelled+=cents-paid;}
    else {
      const paid=payment.status==='paid'?cents:payment.status==='half'?Math.round(cents/2):0;
      total.paid+=paid; total.remaining+=cents-paid;
      const days=daysUntil(payment.due);
      if(payment.status!=='paid' && days>=0&&days<=3) alerts.push(record.name+' · '+(index+1)+'. ay ödemesine '+days+' gün kaldı.');
    }
    totals.set(unit,total);
  }
  for(const record of chosen) {
    const end=contractEnd(record);
    if(!record.terminatedOn&&end&&daysUntil(end)>=0&&daysUntil(end)<=15) alerts.push(record.name+' · Sözleşmenin bitmesine '+daysUntil(end)+' gün kaldı.');
  }
  $('financeAlerts').textContent=alerts.join(' ');
  const allRows=chosen.flatMap(record=>(record.paymentPlan||[]).map(payment=>({record,payment})));
  const nextMonth=addMonths(month+'-01',1).slice(0,7);
  const money=(cents,unit)=>{
    if(/^[A-Z]{3}$/.test(unit)) {
      try{return new Intl.NumberFormat('en-GB',{style:'currency',currency:unit,maximumFractionDigits:2}).format(cents/100);}catch{}
    }
    return (cents/100).toFixed(2)+' '+unit;
  };
  const amounts=payment=>{
    const total=Math.round(Number(payment.amount||0)*100);
    const paid=payment.status==='cancelled'?Math.round(Number(payment.paidAmount||0)*100)
      :payment.status==='paid'?total:payment.status==='half'?Math.round(total/2):0;
    return {total,paid,remaining:payment.status==='cancelled'?0:total-paid};
  };
  const units=[...new Set(chosen.map(currency))];
  $('financeKpis').innerHTML=units.map(unit=>{
    const relevant=allRows.filter(row=>currency(row.record)===unit);
    let due=0,paid=0,late=0,next=0;
    for(const {payment} of relevant) {
      const a=amounts(payment),m=payment.due.slice(0,7);
      if(m===month) {due+=a.remaining;paid+=a.paid;}
      if(payment.due<today()) late+=a.remaining;
      if(m===nextMonth) next+=a.remaining;
    }
    const cards=[['Bu ay ödenecek',due],['Bu ay ödendi',paid],['Gecikmiş ödemeler',late],['Gelecek ayın bütçesi',next]];
    return '<div><h2 class="kpi-currency">'+escape(unit)+'</h2><div class="kpi-grid">'+cards.map(([label,value])=>'<div class="finance-kpi"><small>'+label+'</small><strong>'+escape(money(value,unit))+'</strong></div>').join('')+'</div>';
  }).join('')||'<p>Finans göstergeleri için aylık ödeme planı ekle.</p>';
  $('financeForecast').innerHTML=units.map(unit=>{
    const forecast=Array.from({length:6},(_,index)=>{
      const date=addMonths(month+'-01',index);
      const rows=allRows.filter(row=>currency(row.record)===unit && row.payment.due.slice(0,7)===date.slice(0,7));
      const budget=rows.reduce((sum,row)=>sum+amounts(row.payment).remaining,0);
      return {date,budget};
    });
    const max=Math.max(1,...forecast.map(point=>point.budget));
    return '<section class="forecast"><h2>Aylık ödeme tahmini · '+escape(unit)+'</h2><div class="forecast-grid">'+forecast.map(point=>'<div class="forecast-column"><strong>'+escape(money(point.budget,unit))+'</strong><div class="forecast-bar" style="height:'+Math.round(point.budget/max*120)+'px"></div><span>'+escape(new Intl.DateTimeFormat('tr-TR',{month:'short',year:'2-digit',timeZone:'UTC'}).format(new Date(point.date+'T00:00:00Z')))+'</span></div>').join('')+'</div></section>';
  }).join('');
  $('financeTotals').innerHTML=[...totals].map(([unit,total])=>'<div class="finance-total"><strong>'+escape(unit)+'</strong><span>Ödenen '+(total.paid/100).toFixed(2)+'</span><span>Kalan '+(total.remaining/100).toFixed(2)+'</span><span>İptal '+(total.cancelled/100).toFixed(2)+'</span>'+(total.missing?'<small>'+total.missing+' tutar belirtilmemiş</small>':'')+'</div>').join('');
  $('financeRows').innerHTML='<table class="table"><thead><tr><th>Influencer / Marka</th><th>Ay</th><th>Ödeme tarihi</th><th>Tutar</th><th>Durum</th></tr></thead><tbody>'+rows.map(({record,payment,index})=>{
    const late=!['paid','cancelled'].includes(payment.status)&&daysUntil(payment.due)<0;
    return '<tr class="'+(late?'finance-late':'')+'"><td>'+escape(record.name)+'<small>'+escape(record.brand)+'</small></td><td>'+(index+1)+'. ay</td><td>'+stamp(payment.due)+'</td><td>'+escape(payment.amount||'—')+' '+escape(currency(record))+'</td><td>'+(late?'Gecikti · ':'')+escape(payment.status==='cancelled'?'İptal':paymentLabels[payment.status])+'</td></tr>';
  }).join('')+'</tbody></table>'+(rows.length?'':'<p>Bu filtrelerde aylık ödeme kaydı yok.</p>');
}
['financeBrand','financePerson','financeCurrency','financeMonth'].forEach(id=>$(id).onchange=renderFinance);
setInterval(()=>{if(ready) renderFinance();},60000);

function setSection(finance) {
  $('financePage').hidden=!finance;
  $('crmPage').hidden=finance;
  const nav=$('brands').closest('nav');
  nav.hidden=finance;
  if($('addBrand')) $('addBrand').hidden=finance;
  if($('add')) $('add').hidden=finance;
  $('showFinance').setAttribute('aria-pressed',String(finance));
  $('showCrm').setAttribute('aria-pressed',String(!finance));
  if(finance && ready) renderFinance();
}
$('showFinance').onclick=()=>{location.hash='finans';setSection(true);};
$('showCrm').onclick=()=>{location.hash='is-birlikleri';setSection(false);};
window.addEventListener('hashchange',()=>setSection(location.hash==='#finans'));
setSection(location.hash==='#finans');
