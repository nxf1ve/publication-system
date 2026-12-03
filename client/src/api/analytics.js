import { Chart } from 'chart.js'
import ExcelJS from 'exceljs'
import http from './http'

export const getPersonalAnalytics = (params = {}) => http.get('/analytics/personal', { params })
export const getDepartmentAnalytics = (params = {}) => http.get('/analytics/departments', { params })

export async function downloadXlsx(filename, sheetName, rows) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(sheetName || 'Отчёт')
  rows.forEach(row => sheet.addRow(row))
  sheet.getRow(1).font = { bold: true }
  sheet.columns.forEach(column => {
    let max = 10
    column.eachCell({ includeEmpty: true }, cell => {
      const length = String(cell.value ?? '').length
      if (length > max) max = length
    })
    column.width = Math.min(max + 2, 40)
  })
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** Export a single named-count report as Excel: header value + Количество. */
export function exportNamedCountExcel(filename, valueHeader, items) {
  const rows = [[valueHeader, 'Количество'], ...(items ?? []).map(item => [item.name, item.count])]
  return downloadXlsx(filename, valueHeader, rows)
}

function nextPaint() {
  return new Promise(resolve => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })
}

function resizeCharts() {
  document.querySelectorAll('canvas').forEach(canvas => {
    const chart = Chart.getChart(canvas)
    if (!chart) return
    // Skip animations so the bitmap is ready before we snapshot for print.
    chart.options.animation = false
    chart.resize()
    chart.update('none')
    chart.draw()
  })
}

async function freezeChartsAsImages() {
  const pending = []
  document.querySelectorAll('.chart-canvas-wrap canvas').forEach(canvas => {
    if (canvas.dataset.printFrozen === '1') return
    if (!canvas.width || !canvas.height) return

    const image = document.createElement('img')
    image.className = 'chart-print-image'
    image.alt = ''
    image.src = canvas.toDataURL('image/png')
    canvas.dataset.printFrozen = '1'
    canvas.setAttribute('hidden', '')
    canvas.insertAdjacentElement('afterend', image)
    if (typeof image.decode === 'function') {
      pending.push(image.decode().catch(() => {}))
    }
  })
  await Promise.all(pending)
}

function thawChartImages() {
  document.querySelectorAll('.chart-canvas-wrap canvas[data-print-frozen="1"]').forEach(canvas => {
    canvas.nextElementSibling?.classList.contains('chart-print-image')
      && canvas.nextElementSibling.remove()
    canvas.removeAttribute('hidden')
    delete canvas.dataset.printFrozen
  })
}

/**
 * Print analytics as PDF.
 * @param {string} [reportId] optional data-report id for a single chart; omit for summary.
 */
export async function printAnalytics(reportId) {
  const root = document.documentElement
  document.querySelectorAll('.chart-card.print-target').forEach(card => card.classList.remove('print-target'))
  root.classList.remove('printing', 'printing-single')
  thawChartImages()

  const target = reportId ? document.querySelector(`[data-report="${reportId}"]`) : null
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    thawChartImages()
    root.classList.remove('printing', 'printing-single')
    target?.classList.remove('print-target')
    resizeCharts()
    window.removeEventListener('afterprint', cleanup)
  }

  root.classList.add('printing')
  if (reportId && target) {
    root.classList.add('printing-single')
    target.classList.add('print-target')
  }
  void root.offsetHeight

  // First print often raced Chart.js redraw after layout switch — wait for paint.
  resizeCharts()
  await nextPaint()
  resizeCharts()
  await nextPaint()
  await freezeChartsAsImages()

  // Keep printing-single until the dialog closes — Chrome refreshes a live preview.
  window.addEventListener('afterprint', cleanup)
  window.print()
}
