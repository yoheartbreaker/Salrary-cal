// Frontend JS: fetch paymatrix, calculate, call API, render result
const el = id => document.getElementById(id);

function currency(x){ return Number(x).toLocaleString('en-IN', {maximumFractionDigits:2}); }

async function loadPaymatrix(){
  const res = await fetch('/api/paymatrix');
  const data = await res.json();
  const sel = el('designation');
  sel.innerHTML = '<option value="">-- Custom / enter basic --</option>';
  for(const key of Object.keys(data)){
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = `${data[key].label} (₹ ${data[key].basic})`;
    sel.appendChild(opt);
  }
  sel.addEventListener('change', () => {
    const key = sel.value;
    if(key && data[key]) el('basic').value = data[key].basic;
  });
}

function renderBreakdown(items, net){
  const tbody = el('breakdown').querySelector('tbody');
  tbody.innerHTML = '';
  items.forEach(it => {
    const tr = document.createElement('tr');
    const tdLabel = document.createElement('td');
    tdLabel.className = 'label';
    tdLabel.textContent = it.label;
    const tdVal = document.createElement('td');
    tdVal.style.textAlign = 'right';
    tdVal.textContent = (it.value >= 0 ? '₹ ' : '- ₹ ') + currency(Math.abs(it.value));
    if(it.isBold){
      tdLabel.style.fontWeight = '600';
      tdVal.style.fontWeight = '600';
    }
    tr.appendChild(tdLabel); tr.appendChild(tdVal);
    tbody.appendChild(tr);
  });
  el('netPay').textContent = '₹ ' + currency(net >= 0 ? net : 0);
  el('resultCard').hidden = false;
}

async function calcAndSave(){
  const payload = {
    employeeName: el('employeeName').value,
    designationKey: el('designation').value,
    basic: Number(el('basic').value) || 0,
    daPercent: Number(el('da_percent').value) || 0,
    hraPercent: Number(el('hra_percent').value) || 0,
    allowances: {
      special: Number(el('special').value) || 0,
      ta: Number(el('ta').value) || 0,
      other: Number(el('other_allow').value) || 0
    },
    deductions: {
      pfPercent: Number(el('pf_percent').value) || 0,
      other: Number(el('other_ded').value) || 0
    }
  };

  const r = await fetch('/api/calculate', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  });
  const data = await r.json();
  if (data.error) return alert('Error: ' + (data.error));
  const result = data.result;
  const breakdown = [
    {label: 'Basic Pay', value: result.basic},
    {label: `DA (${el('da_percent').value || 0}%)`, value: result.da},
    {label: `HRA (${el('hra_percent').value || 0}%)`, value: result.hra},
    {label: 'Special Allowance', value: result.special},
    {label: 'TA', value: result.ta},
    {label: 'Other Allowances', value: result.otherAllow},
    {label: 'Gross Salary', value: result.gross, isBold: true},
    {label: `PF (${el('pf_percent').value || 0}% of Basic)`, value: -result.pf},
    {label: 'Professional Tax', value: -result.profTax},
    {label: 'Other Deductions', value: -result.otherDed},
    {label: 'TDS (Monthly)', value: -result.tdsMonthly},
    {label: 'Total Deductions', value: -result.totalDeductions, isBold: true}
  ];
  renderBreakdown(breakdown, result.netPay);

  // show download link
  el('downloadPdf').href = `/api/payslip/${data.id}/pdf`;

  // refresh payslip list
  loadPayslips();
}

async function loadPayslips(){
  const res = await fetch('/api/payslips');
  const rows = await res.json();
  const ul = el('payslipList');
  ul.innerHTML = '';
  rows.forEach(r => {
    const li = document.createElement('li');
    li.innerHTML = `${r.id} • ${r.employee_name || '(no name)'} • ${r.designation || ''} • Net ₹ ${Number(r.net_pay).toLocaleString('en-IN', {maximumFractionDigits:2})} • <a href="/api/payslip/${r.id}/pdf" target="_blank">PDF</a>`;
    ul.appendChild(li);
  });
}

function resetForm(){
  el('employeeName').value = '';
  el('designation').value = '';
  el('basic').value = 20000;
  el('da_percent').value = 0;
  el('hra_percent').value = 24;
  el('special').value = 0;
  el('ta').value = 0;
  el('other_allow').value = 0;
  el('pf_percent').value = 12;
  el('other_ded').value = 0;
  el('resultCard').hidden = true;
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadPaymatrix();
  loadPayslips();
  el('calc').addEventListener('click', calcAndSave);
  el('reset').addEventListener('click', resetForm);
});
