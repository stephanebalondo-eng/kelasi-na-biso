import { formatMoney } from './api.js'

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])

const toNumber = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const formatNumber = (value, maximumFractionDigits = 0) =>
  toNumber(value).toLocaleString('fr-FR', { maximumFractionDigits })

const formatPercent = (value) => `${formatNumber(value, 1)} %`

function formatMonth(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value || ''))
  if (!match) return escapeHtml(value || '—')
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
    .format(new Date(Number(match[1]), Number(match[2]) - 1, 1))
}

function rowsOrEmpty(rows, columnCount, message) {
  return rows.length
    ? rows.join('')
    : `<tr><td class="empty-row" colspan="${columnCount}">${escapeHtml(message)}</td></tr>`
}

export function calculateAttendanceRate(history = {}) {
  const totals = history.totals || {}
  const recordedTotal = Object.values(totals).reduce((sum, value) => sum + toNumber(value), 0)
  const total = toNumber(history.total_records) || recordedTotal
  const excused = toNumber(totals.EXCUSED)
  const expected = Math.max(0, total - excused)
  const presentOrLate = toNumber(totals.PRESENT) + toNumber(totals.LATE)
  return expected ? Math.min(100, (presentOrLate / expected) * 100) : 0
}

export function buildInstitutionalReport({
  schoolName,
  academicYear,
  generatedAt = new Date(),
  report = {},
  activeStudents = 0,
  activeClasses = 0,
  activeStaff = 0,
  classes = [],
}) {
  const attendance = report.attendance_history || {}
  const attendanceTotals = attendance.totals || {}
  const attendanceRate = calculateAttendanceRate(attendance)
  const gradeSummary = report.grade_summary || {}
  const gradesBySubject = report.grades_by_subject || []
  const paymentsByCurrency = report.payments_by_currency || []
  const enrollments = (report.enrollments_by_month || []).slice(-12)
  const attendanceByMonth = (attendance.by_month || []).slice(-12)
  const paymentsByMonth = (report.payments_by_month || []).slice(-24)
  const maxEnrollment = Math.max(1, ...enrollments.map((item) => toNumber(item.total)))
  const generatedLabel = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(generatedAt)
  const reportReference = `KNB-${generatedAt.getFullYear()}${String(generatedAt.getMonth() + 1).padStart(2, '0')}${String(generatedAt.getDate()).padStart(2, '0')}`
  const safeSchoolName = escapeHtml(schoolName || 'Établissement')
  const safeAcademicYear = escapeHtml(academicYear || 'Non renseignée')
  const safeReportReference = escapeHtml(reportReference)
  const executiveSummary = `Au ${generatedLabel}, l’établissement compte ${formatNumber(activeStudents)} élèves actifs, ${formatNumber(activeClasses)} classes et ${formatNumber(activeStaff)} membres du personnel. L’assiduité s’établit à ${formatPercent(attendanceRate)} et la moyenne générale à ${formatPercent(gradeSummary.average_percent)} sur ${formatNumber(gradeSummary.total)} évaluations actives.`

  const enrollmentRows = enrollments.map((item) => {
    const total = toNumber(item.total)
    const width = Math.round((total / maxEnrollment) * 100)
    return `<tr>
      <td>${formatMonth(item.month)}</td>
      <td class="bar-cell"><span class="bar-track"><span class="bar-fill" style="width:${width}%"></span></span><strong>${formatNumber(total)}</strong></td>
    </tr>`
  })

  const attendanceRows = attendanceByMonth.map((item) => `<tr>
    <td>${formatMonth(item.month)}</td>
    <td>${formatNumber(item.total)}</td>
    <td>${formatNumber(item.present)}</td>
    <td>${formatNumber(item.late)}</td>
    <td>${formatNumber(item.absent)}</td>
    <td>${formatNumber(item.excused)}</td>
  </tr>`)

  const gradeRows = gradesBySubject.map((item) => `<tr>
    <td>${escapeHtml(item.subject || 'Matière non renseignée')}</td>
    <td>${formatNumber(item.total)}</td>
    <td><strong>${formatPercent(item.average_percent)}</strong></td>
  </tr>`)

  const paymentRows = paymentsByCurrency.map((item) => `<tr>
    <td>${escapeHtml(item.currency || '—')}</td>
    <td>${formatNumber(item.confirmed_count)}</td>
    <td class="amount">${escapeHtml(formatMoney(item.confirmed_minor, item.currency))}</td>
    <td>${formatNumber(item.reversed_count)}</td>
    <td class="amount">${escapeHtml(formatMoney(item.reversed_minor, item.currency))}</td>
  </tr>`)

  const monthlyPaymentRows = paymentsByMonth.map((item) => `<tr>
    <td>${formatMonth(item.month)}</td>
    <td>${escapeHtml(item.currency || '—')}</td>
    <td>${formatNumber(item.confirmed_count)}</td>
    <td class="amount">${escapeHtml(formatMoney(item.confirmed_minor, item.currency))}</td>
  </tr>`)

  const classRows = classes.map((item) => {
    const capacity = toNumber(item.capacity)
    const students = toNumber(item.student_count)
    const occupancy = capacity ? Math.min(100, Math.round((students / capacity) * 100)) : 0
    return `<tr>
      <td><strong>${escapeHtml(item.name || 'Classe non renseignée')}</strong></td>
      <td>${escapeHtml(item.level || '—')}</td>
      <td>${formatNumber(students)} / ${formatNumber(capacity)}</td>
      <td>${formatNumber(occupancy)} %</td>
      <td>${escapeHtml(item.status === 'ACTIVE' ? 'Active' : item.status || '—')}</td>
    </tr>`
  })

  const attendanceTotal = toNumber(attendance.total_records) ||
    Object.values(attendanceTotals).reduce((sum, value) => sum + toNumber(value), 0)
  const attendanceSummary = [
    ['Présences', attendanceTotals.PRESENT],
    ['Retards', attendanceTotals.LATE],
    ['Absences', attendanceTotals.ABSENT],
    ['Excusés', attendanceTotals.EXCUSED],
  ].map(([label, value]) => `<div class="status-item"><span>${label}</span><strong>${formatNumber(value)}</strong></div>`).join('')

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rapport institutionnel — ${safeSchoolName}</title>
  <style>
    :root { color-scheme: light; font-family: "Aptos", "Segoe UI", Arial, sans-serif; color: #172033; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #e9edf3; color: #172033; font-size: 12px; line-height: 1.55; }
    .print-toolbar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 11px max(16px, calc((100% - 900px) / 2)); border-bottom: 1px solid #d7deea; background: rgba(255, 255, 255, .97); color: #475569; font-size: 12px; }
    .print-toolbar button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 8px; background: #a98243; color: #fff; cursor: pointer; font: inherit; font-weight: 750; }
    .print-toolbar button:hover { background: #896a36; }
    .cover-page { position: relative; display: flex; min-height: 820px; flex-direction: column; justify-content: space-between; overflow: hidden; max-width: 900px; margin: 24px auto; padding: 48px 54px; background: #0b1527; color: #f8fafc; box-shadow: 0 24px 70px rgba(11, 21, 39, .24); }
    .cover-page::before { position: absolute; top: 18%; right: -140px; width: 420px; height: 420px; border: 1px solid rgba(215, 181, 109, .27); border-radius: 50%; box-shadow: 0 0 0 24px rgba(215, 181, 109, .025), 0 0 0 58px rgba(215, 181, 109, .025), 0 0 0 94px rgba(215, 181, 109, .025); content: ""; }
    .cover-page::after { position: absolute; right: 9%; bottom: 18%; width: 210px; height: 210px; border: 1px solid rgba(215, 181, 109, .15); border-radius: 50%; content: ""; }
    .cover-frame { position: absolute; inset: 14px; border: 1px solid rgba(215, 181, 109, .38); pointer-events: none; }
    .cover-brand, .cover-content, .cover-bottom { position: relative; z-index: 1; }
    .cover-brand { display: flex; align-items: center; gap: 12px; }
    .brand-emblem { display: grid; width: 46px; height: 46px; place-items: center; border: 1px solid #d7b56d; border-radius: 50%; color: #f1d99e; font-family: Georgia, serif; font-size: 23px; font-weight: 700; }
    .cover-brand-name { display: block; color: #fff; font-size: 15px; font-weight: 800; letter-spacing: .035em; }
    .cover-brand-caption { display: block; margin-top: 2px; color: #b8c1d0; font-size: 8px; font-weight: 700; letter-spacing: .2em; }
    .cover-classification { margin-left: auto; padding: 7px 10px; border: 1px solid rgba(215, 181, 109, .5); color: #ead49a; font-size: 8px; font-weight: 800; letter-spacing: .16em; }
    .cover-content { max-width: 620px; padding: 60px 0 44px; }
    .cover-kicker { display: flex; align-items: center; gap: 10px; margin: 0 0 18px; color: #e3c783; font-size: 9px; font-weight: 800; letter-spacing: .23em; text-transform: uppercase; }
    .cover-kicker::before { width: 27px; height: 1px; background: #d7b56d; content: ""; }
    .cover-title { margin: 0; color: #fff; font-family: Georgia, "Times New Roman", serif; font-size: clamp(42px, 6vw, 64px); font-weight: 400; letter-spacing: -.045em; line-height: 1.02; }
    .cover-title span { color: #e3c783; font-style: italic; }
    .cover-description { max-width: 460px; margin: 20px 0 0; color: #c0c9d6; font-size: 13px; line-height: 1.8; }
    .cover-rule { width: 66px; height: 2px; margin: 27px 0; background: linear-gradient(90deg, #d7b56d, transparent); }
    .cover-details { display: grid; max-width: 600px; grid-template-columns: 1.4fr 1fr; gap: 0 30px; }
    .cover-detail { min-width: 0; padding: 12px 0; border-top: 1px solid rgba(215, 181, 109, .26); }
    .cover-detail span { display: block; margin-bottom: 4px; color: #9eacbe; font-size: 8px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
    .cover-detail strong { display: block; overflow-wrap: anywhere; color: #f8fafc; font-size: 12px; font-weight: 650; }
    .cover-highlights { display: flex; flex-wrap: wrap; gap: 28px; margin-top: 27px; }
    .cover-highlight strong { display: block; color: #e3c783; font-family: Georgia, serif; font-size: 25px; font-weight: 400; }
    .cover-highlight span { display: block; margin-top: 2px; color: #aeb9c8; font-size: 8px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
    .cover-bottom { display: flex; justify-content: space-between; gap: 16px; padding-top: 14px; border-top: 1px solid rgba(215, 181, 109, .28); color: #aeb9c8; font-size: 8px; letter-spacing: .08em; }
    .document { max-width: 900px; margin: 24px auto; padding: 38px 42px; background: #fff; box-shadow: 0 16px 50px rgba(15, 23, 42, .12); }
    .report-page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding-bottom: 13px; border-bottom: 1px solid #d9dfE8; }
    .report-page-brand { color: #14243b; font-size: 11px; font-weight: 850; letter-spacing: .03em; }
    .report-page-brand span { display: block; margin-top: 2px; color: #8b6d3c; font-size: 7px; letter-spacing: .2em; }
    .report-reference { color: #737f8f; font-size: 8px; font-weight: 700; letter-spacing: .1em; text-align: right; }
    .report-heading { padding: 22px 0 12px; }
    .eyebrow { margin: 0 0 5px; color: #987641; font-size: 8px; font-weight: 850; letter-spacing: .19em; text-transform: uppercase; }
    h1 { margin: 0; color: #13243c; font-family: Georgia, "Times New Roman", serif; font-size: 25px; font-weight: 500; letter-spacing: -.035em; }
    .subtitle { margin: 6px 0 0; color: #697586; font-size: 10px; }
    .executive-summary { margin: 12px 0 15px; padding: 12px 15px; border-left: 3px solid #c5a15d; background: #f7f5ef; }
    .executive-summary strong { display: block; margin-bottom: 3px; color: #6f552d; font-size: 8px; font-weight: 850; letter-spacing: .15em; text-transform: uppercase; }
    .executive-summary p { margin: 0; color: #526071; font-size: 9px; line-height: 1.65; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 15px 0 20px; }
    .kpi { position: relative; overflow: hidden; padding: 11px 12px; border: 1px solid #e4e7eb; border-radius: 6px; background: linear-gradient(145deg, #fff, #faf9f5); }
    .kpi::before { position: absolute; inset: 0 auto 0 0; width: 2px; background: #c5a15d; content: ""; }
    .kpi-label { color: #737f8f; font-size: 7px; font-weight: 850; letter-spacing: .12em; text-transform: uppercase; }
    .kpi-value { margin-top: 5px; color: #18304f; font-family: Georgia, serif; font-size: 21px; font-weight: 500; letter-spacing: -.025em; }
    .kpi-note { margin-top: 2px; color: #7a8491; font-size: 8px; }
    .report-section { margin-top: 20px; }
    .section-heading { display: flex; align-items: center; gap: 9px; margin-bottom: 9px; padding-bottom: 7px; border-bottom: 1px solid #e3e6eb; break-after: avoid; }
    .section-number { display: grid; width: 25px; height: 25px; flex: 0 0 auto; place-items: center; border: 1px solid #d4bd8c; border-radius: 50%; color: #896b35; font-family: Georgia, serif; font-size: 9px; }
    h2 { margin: 0; color: #172b47; font-family: Georgia, "Times New Roman", serif; font-size: 13px; font-weight: 600; }
    .section-note { margin: 2px 0 0; color: #778292; font-size: 8px; }
    .status-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; margin: 9px 0 11px; }
    .status-item { display: flex; justify-content: space-between; gap: 8px; padding: 7px 9px; border: 1px solid #e7e9ed; border-radius: 5px; color: #6f7b8a; font-size: 8px; }
    .status-item strong { color: #1d304b; font-size: 9px; font-variant-numeric: tabular-nums; }
    table { width: 100%; margin-top: 7px; border-collapse: collapse; }
    thead { display: table-header-group; }
    th { padding: 7px 8px; border-bottom: 2px solid #c5a15d; background: #172b47; color: #fff; font-size: 7px; font-weight: 800; letter-spacing: .1em; text-align: left; text-transform: uppercase; }
    td { padding: 7px 8px; border-bottom: 1px solid #e9ebef; color: #425064; font-size: 9px; vertical-align: middle; }
    tr { break-inside: avoid; }
    tbody tr:nth-child(even) { background: #fafaf8; }
    tbody td strong { color: #1d304b; }
    .amount { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .empty-row { padding: 13px; color: #768293; font-style: italic; text-align: center; }
    .bar-cell { display: flex; align-items: center; gap: 9px; }
    .bar-track { display: block; width: 100%; max-width: 250px; height: 6px; overflow: hidden; border-radius: 99px; background: #eceef1; }
    .bar-fill { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #9b7941, #dfc47e); }
    .bar-cell strong { min-width: 24px; color: #1e293b; text-align: right; }
    .method-note { margin-top: 7px; color: #788393; font-size: 8px; }
    .signature-panel { display: grid; grid-template-columns: 1.2fr 1fr 1fr; gap: 18px; margin-top: 24px; padding: 15px; border: 1px solid #e3e6eb; border-radius: 6px; background: #fbfaf7; break-inside: avoid; }
    .signature-panel strong { display: block; color: #33445b; font-size: 8px; font-weight: 850; letter-spacing: .1em; text-transform: uppercase; }
    .signature-line { height: 24px; margin-top: 8px; border-bottom: 1px solid #c9ced6; }
    .signature-caption { margin-top: 4px; color: #7b8491; font-size: 7px; }
    .report-footer { display: flex; justify-content: space-between; gap: 14px; margin-top: 17px; padding-top: 9px; border-top: 1px solid #d9dfe8; color: #7a8491; font-size: 7px; }
    @page { size: A4 portrait; margin: 17mm 14mm 18mm; @top-left { color: #8b6d3c; content: "KELASI NA BISO  ·  RAPPORT CONFIDENTIEL"; font: 700 7px "Segoe UI", Arial, sans-serif; letter-spacing: .12em; } @top-right { color: #667386; content: "${safeReportReference}"; font: 7px "Segoe UI", Arial, sans-serif; } @bottom-left { color: #7b8491; content: "Document de pilotage"; font: 7px "Segoe UI", Arial, sans-serif; } @bottom-right { color: #7b8491; content: "Page " counter(page) " / " counter(pages); font: 7px "Segoe UI", Arial, sans-serif; } }
    @page:first { @top-left { content: ""; } @top-right { content: ""; } }
    @media (max-width: 680px) {
      .cover-page { min-height: 100vh; margin: 0; padding: 34px 28px; }
      .cover-details { grid-template-columns: 1fr; }
      .cover-title { font-size: 44px; }
      .document { margin: 0; padding: 26px 18px; }
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .status-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .report-section { overflow-x: auto; }
      table { min-width: 520px; }
    }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { background: #fff; font-size: 9px; }
      .print-toolbar { display: none; }
      .cover-page { max-width: none; min-height: 260mm; margin: 0; padding: 16mm 15mm; box-shadow: none; break-after: page; }
      .cover-content { padding: 0 0 30px; }
      .cover-title { font-size: 49px; }
      .document { max-width: none; margin: 0; padding: 0; box-shadow: none; }
      .report-section { margin-top: 16px; overflow: visible; }
      table { min-width: 0; }
      .report-footer { break-inside: avoid; }
      a { color: inherit; text-decoration: none; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <span>Votre dossier VIP est prêt. Activez les arrière-plans dans l’impression pour conserver la couverture bleu nuit et or.</span>
    <button type="button" onclick="window.print()">Imprimer / Enregistrer en PDF</button>
  </div>
  <section class="cover-page">
    <div class="cover-frame" aria-hidden="true"></div>
    <div class="cover-brand">
      <div class="brand-emblem" aria-hidden="true">K</div>
      <div><span class="cover-brand-name">Kelasi Na Biso</span><span class="cover-brand-caption">GESTION SCOLAIRE</span></div>
      <span class="cover-classification">ÉDITION OFFICIELLE · CONFIDENTIEL</span>
    </div>
    <div class="cover-content">
      <p class="cover-kicker">Direction générale · Rapport de pilotage</p>
      <h1 class="cover-title">Rapport<br><span>institutionnel</span></h1>
      <p class="cover-description">Une lecture claire et consolidée de la performance pédagogique, de l’assiduité, des effectifs et de la situation financière de votre établissement.</p>
      <div class="cover-rule"></div>
      <div class="cover-details">
        <div class="cover-detail"><span>Établissement</span><strong>${safeSchoolName}</strong></div>
        <div class="cover-detail"><span>Année scolaire</span><strong>${safeAcademicYear}</strong></div>
        <div class="cover-detail"><span>Émis le</span><strong>${escapeHtml(generatedLabel)}</strong></div>
        <div class="cover-detail"><span>Référence du dossier</span><strong>${safeReportReference}</strong></div>
      </div>
      <div class="cover-highlights">
        <div class="cover-highlight"><strong>${formatNumber(activeStudents)}</strong><span>Élèves actifs</span></div>
        <div class="cover-highlight"><strong>${formatNumber(activeClasses)}</strong><span>Classes</span></div>
        <div class="cover-highlight"><strong>${formatPercent(attendanceRate)}</strong><span>Assiduité</span></div>
      </div>
    </div>
    <div class="cover-bottom"><span>DOCUMENT DE DIRECTION · DIFFUSION CONTRÔLÉE</span><span>Kelasi Na Biso</span></div>
  </section>
  <main class="document">
    <div class="report-page-head">
      <div class="report-page-brand">Kelasi Na Biso<span>GESTION SCOLAIRE</span></div>
      <div class="report-reference">DOSSIER ${safeReportReference}<br>ANNÉE ${safeAcademicYear}</div>
    </div>
    <header class="report-heading">
      <p class="eyebrow">Vue de direction · Synthèse exécutive</p>
      <h1>Performance de l’établissement</h1>
      <p class="subtitle">${safeSchoolName} · document établi le ${escapeHtml(generatedLabel)}</p>
    </header>
    <div class="executive-summary"><strong>Note de synthèse</strong><p>${escapeHtml(executiveSummary)} Les montants sont présentés séparément par devise.</p></div>
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Élèves actifs</div><div class="kpi-value">${formatNumber(activeStudents)}</div><div class="kpi-note">Dossiers actifs</div></div>
      <div class="kpi"><div class="kpi-label">Classes actives</div><div class="kpi-value">${formatNumber(activeClasses)}</div><div class="kpi-note">Groupes en activité</div></div>
      <div class="kpi"><div class="kpi-label">Personnel actif</div><div class="kpi-value">${formatNumber(activeStaff)}</div><div class="kpi-note">Équipe de l’établissement</div></div>
      <div class="kpi"><div class="kpi-label">Assiduité</div><div class="kpi-value">${formatPercent(attendanceRate)}</div><div class="kpi-note">${formatNumber(attendanceTotal)} pointages analysés</div></div>
    </div>

    <section class="report-section">
      <div class="section-heading"><span class="section-number">01</span><div><h2>Résultats pédagogiques</h2><p class="section-note">Moyennes calculées sur les évaluations actives.</p></div></div>
      <div class="status-grid">
        <div class="status-item"><span>Moyenne générale</span><strong>${formatPercent(gradeSummary.average_percent)}</strong></div>
        <div class="status-item"><span>Évaluations actives</span><strong>${formatNumber(gradeSummary.total)}</strong></div>
      </div>
      <table><thead><tr><th>Matière</th><th>Évaluations</th><th>Moyenne</th></tr></thead><tbody>
        ${rowsOrEmpty(gradeRows, 3, 'Aucune évaluation enregistrée pour la période.')}
      </tbody></table>
    </section>

    <section class="report-section">
      <div class="section-heading"><span class="section-number">02</span><div><h2>Assiduité et présence</h2><p class="section-note">Répartition des pointages et évolution mensuelle.</p></div></div>
      <div class="status-grid">${attendanceSummary}</div>
      <table><thead><tr><th>Mois</th><th>Pointages</th><th>Présents</th><th>Retards</th><th>Absents</th><th>Excusés</th></tr></thead><tbody>
        ${rowsOrEmpty(attendanceRows, 6, 'Aucun pointage de présence enregistré.')}
      </tbody></table>
      <p class="method-note">Taux d’assiduité = (présents + retards) / pointages attendus, les absences excusées étant exclues du dénominateur.</p>
    </section>

    <section class="report-section">
      <div class="section-heading"><span class="section-number">03</span><div><h2>Évolution des inscriptions</h2><p class="section-note">Douze derniers mois disponibles.</p></div></div>
      <table><thead><tr><th>Mois</th><th>Inscriptions</th></tr></thead><tbody>
        ${rowsOrEmpty(enrollmentRows, 2, 'Aucune inscription enregistrée pour la période.')}
      </tbody></table>
    </section>

    <section class="report-section">
      <div class="section-heading"><span class="section-number">04</span><div><h2>Synthèse financière</h2><p class="section-note">Encaissements enregistrés, présentés séparément par devise.</p></div></div>
      <table><thead><tr><th>Devise</th><th>Paiements confirmés</th><th>Montant confirmé</th><th>Contrepassés</th><th>Montant contrepassé</th></tr></thead><tbody>
        ${rowsOrEmpty(paymentRows, 5, 'Aucun paiement enregistré.')}
      </tbody></table>
      ${paymentsByMonth.length ? `<h3>Encaissements mensuels</h3><table><thead><tr><th>Mois</th><th>Devise</th><th>Paiements confirmés</th><th>Montant confirmé</th></tr></thead><tbody>${monthlyPaymentRows.join('')}</tbody></table>` : ''}
    </section>

    <section class="report-section">
      <div class="section-heading"><span class="section-number">05</span><div><h2>Occupation des classes</h2><p class="section-note">Effectifs inscrits comparés à la capacité des classes.</p></div></div>
      <table><thead><tr><th>Classe</th><th>Niveau</th><th>Effectif / capacité</th><th>Occupation</th><th>État</th></tr></thead><tbody>
        ${rowsOrEmpty(classRows, 5, 'Aucune classe disponible.')}
      </tbody></table>
    </section>

    <section class="signature-panel">
      <div><strong>Validation de la direction</strong><div class="signature-line"></div><p class="signature-caption">Nom et qualité du responsable</p></div>
      <div><strong>Visa / signature</strong><div class="signature-line"></div><p class="signature-caption">Signature et cachet de l’établissement</p></div>
      <div><strong>Date de validation</strong><div class="signature-line"></div><p class="signature-caption">À compléter par la direction</p></div>
    </section>

    <footer class="report-footer"><span>Source : données de gestion de l’établissement.</span><span>Document généré par Kelasi Na Biso.</span></footer>
  </main>
  <script>window.addEventListener('load', () => setTimeout(() => window.print(), 250), { once: true });</script>
</body>
</html>`
}
