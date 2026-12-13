(function (globalScope) {
  'use strict';

  const DEFAULT_ROWS = 10000;
  const K_RUNS = 5000;

  // =========================================================
  // 1. Generator Dataset Saham Deterministik (10.000 baris)
  // =========================================================
  function generateSampleDataset(totalRows) {
    const count = typeof totalRows === 'number' && totalRows > 0 ? totalRows : DEFAULT_ROWS;
    const byDate = [];
    let epoch = Date.UTC(1987, 0, 2);
    let price = 14.50;

    for (let i = 0; i < count; i++) {
      const day = new Date(epoch).getUTCDay();
      if (day === 6) epoch += 2 * 86400000;
      else if (day === 0) epoch += 86400000;

      const isoDate = new Date(epoch).toISOString().slice(0, 10);
      const wave = Math.sin(i * 0.037) * 2.4 + Math.cos(i * 0.11) * 1.1;
      price = Math.max(5.0, price + 0.018 + wave * 0.25);

      byDate.push({
        date: isoDate,
        close: Math.round(price * 100) / 100
      });

      epoch += 86400000;
    }

    const byClose = byDate.slice().sort((a, b) => a.close - b.close);
    return { byDate, byClose };
  }

  // =========================================================
  // 2. Parser CSV Yahoo Finance / Kaggle
  // =========================================================
  function splitCsvLine(line) {
    const cells = [];
    let cur = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  }

  function parseStockCsv(csvText) {
    if (typeof csvText !== 'string' || !csvText.trim()) {
      throw new Error('File CSV kosong.');
    }

    const lines = csvText.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
    if (lines.length < 2) {
      throw new Error('File CSV minimal harus berisi header dan 1 baris data.');
    }

    const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
    const dateIdx = headers.findIndex((h) => h === 'date' || h === 'timestamp' || h === 'tanggal');
    const closeIdx = headers.findIndex((h) => h === 'close' || h === 'adj close' || h === 'close/last');

    if (dateIdx === -1 || closeIdx === -1) {
      throw new Error('Header CSV harus memiliki kolom "Date" dan "Close" (standar Yahoo Finance / Kaggle).');
    }

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      if (cols.length <= Math.max(dateIdx, closeIdx)) continue;

      const dateRaw = cols[dateIdx].trim();
      const closeRaw = cols[closeIdx].replace(/[$,]/g, '').trim();
      const closeNum = Number(closeRaw);

      if (!dateRaw || dateRaw.toLowerCase() === 'null' || !Number.isFinite(closeNum)) {
        continue;
      }

      rows.push({
        date: dateRaw,
        close: Math.round(closeNum * 100) / 100
      });
    }

    if (rows.length < 2) {
      throw new Error('Jumlah baris valid pada CSV terlalu sedikit (minimal 2 baris).');
    }

    // Urutkan sebelum timer benchmark dimulai
    const byDate = rows.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const byClose = rows.slice().sort((a, b) => a.close - b.close);

    return { byDate, byClose };
  }

  // =========================================================
  // 3. Implementasi Binary Search (Iteratif & Rekursif)
  // =========================================================
  function binarySearchIterative(arr, key, target, n) {
    let low = 0;
    let high = n - 1;
    let steps = 0;

    while (low <= high) {
      steps++;
      const mid = (low + high) >> 1;
      const val = arr[mid][key];
      if (val === target) return { index: mid, steps };
      if (val < target) low = mid + 1;
      else high = mid - 1;
    }

    return { index: -1, steps };
  }

  function binarySearchRecursive(arr, key, target, low, high, steps) {
    if (low > high) return { index: -1, steps };
    steps++;
    const mid = (low + high) >> 1;
    const val = arr[mid][key];
    if (val === target) return { index: mid, steps };
    if (val < target) return binarySearchRecursive(arr, key, target, mid + 1, high, steps);
    return binarySearchRecursive(arr, key, target, low, mid - 1, steps);
  }

  // =========================================================
  // 4. Utilitas Ukuran Input & Default Sizes
  // =========================================================
  function buildDefaultSizes(maxRows) {
    const candidates = [10, 50, 100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
    const filtered = candidates.filter((n) => n < maxRows);
    if (!filtered.includes(maxRows)) filtered.push(maxRows);
    if (filtered.length > 6) {
      const picked = [filtered[0]];
      const step = (filtered.length - 1) / 5;
      for (let i = 1; i < 5; i++) {
        picked.push(filtered[Math.round(i * step)]);
      }
      picked.push(filtered[filtered.length - 1]);
      return Array.from(new Set(picked)).join(', ');
    }
    return filtered.join(', ');
  }

  function parseInputSizes(raw, maxRows) {
    const tokens = String(raw || '')
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 1);

    let clampedCount = 0;
    const valid = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] > maxRows) {
        clampedCount++;
      } else {
        valid.push(tokens[i]);
      }
    }

    const unique = Array.from(new Set(valid)).sort((a, b) => a - b);
    if (unique.length === 0) {
      const fallback = buildDefaultSizes(maxRows)
        .split(',')
        .map((s) => parseInt(s.trim(), 10));
      return { sizes: fallback, warning: `Input tidak valid atau melebihi ${maxRows.toLocaleString('id-ID')} baris; menggunakan ukuran default.` };
    }

    const warning = clampedCount > 0
      ? `Beberapa nilai N melebihi jumlah baris dataset (${maxRows.toLocaleString('id-ID')}) dan dilewati.`
      : '';
    return { sizes: unique, warning };
  }

  // =========================================================
  // 5. Inisialisasi Browser UI & Animasi
  // =========================================================
  if (typeof document !== 'undefined') {
    const sampleData = generateSampleDataset(DEFAULT_ROWS);
    let activeDataset = {
      name: 'Data Sampel AAPL',
      byDate: sampleData.byDate,
      byClose: sampleData.byClose
    };

    const elSubtitle = document.getElementById('dataset-subtitle');
    const elCsvInput = document.getElementById('csv-upload-input');
    const elBtnResetSample = document.getElementById('btn-reset-sample');
    const elBtnTheme = document.getElementById('btn-theme-toggle');

    const elKey = document.getElementById('ctrl-key');
    const elMethod = document.getElementById('ctrl-method');
    const elScenario = document.getElementById('ctrl-scenario');
    const elSizes = document.getElementById('ctrl-sizes');
    const elBtnAnalyze = document.getElementById('btn-analyze');
    const elBenchError = document.getElementById('bench-error');

    const elLegendIter = document.getElementById('legend-iter');
    const elLegendRec = document.getElementById('legend-rec');
    const elBtnExportPng = document.getElementById('btn-export-png');
    const elChartContainer = document.getElementById('chart-container');
    const elChartTooltip = document.getElementById('chart-tooltip');

    const elTableMeta = document.getElementById('table-meta');
    const elTableBody = document.getElementById('table-body');

    let animToken = 0;
    let activeRafIds = [];

    function cancelRunningAnimations() {
      animToken++;
      for (let i = 0; i < activeRafIds.length; i++) {
        cancelAnimationFrame(activeRafIds[i]);
      }
      activeRafIds = [];
    }

    function prefersReducedMotion() {
      return typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function showNotice(msg) {
      if (!msg) {
        elBenchError.textContent = '';
        elBenchError.classList.add('hidden');
      } else {
        elBenchError.textContent = msg;
        elBenchError.classList.remove('hidden');
      }
    }

    function updateSubtitle() {
      const rowCount = activeDataset.byDate.length.toLocaleString('id-ID');
      elSubtitle.textContent = `Perbandingan Running Time Iteratif vs Rekursif (${activeDataset.name} · ${rowCount} baris)`;
    }

    function measureScenario(arr, key, n, scenario, fnType) {
      let targets;
      if (scenario === 'best') {
        targets = [arr[(n - 1) >> 1][key]];
      } else if (scenario === 'worst') {
        targets = [key === 'date' ? '1900-01-01' : -1.0];
      } else {
        targets = [];
        for (let i = 0; i < 32; i++) {
          targets.push(arr[(i * 997 + 13) % n][key]);
        }
      }

      const tLen = targets.length;
      for (let w = 0; w < 100; w++) {
        const t = targets[w % tLen];
        if (fnType === 'iter') binarySearchIterative(arr, key, t, n);
        else binarySearchRecursive(arr, key, t, 0, n - 1, 0);
      }

      let steps = 0;
      let sink = 0;
      const start = performance.now();

      if (fnType === 'iter') {
        for (let i = 0; i < K_RUNS; i++) {
          const res = binarySearchIterative(arr, key, targets[i % tLen], n);
          sink += res.index;
          steps = res.steps;
        }
      } else {
        for (let i = 0; i < K_RUNS; i++) {
          const res = binarySearchRecursive(arr, key, targets[i % tLen], 0, n - 1, 0);
          sink += res.index;
          steps = res.steps;
        }
      }

      const elapsedMs = performance.now() - start;
      if (sink === -999999999) console.log(sink);

      return {
        avgUs: (elapsedMs * 1000) / K_RUNS,
        steps
      };
    }

    function animateCounter(el, targetVal, decimals, delayMs, durationMs, token) {
      if (targetVal === null) {
        el.textContent = '—';
        return;
      }

      if (prefersReducedMotion()) {
        el.textContent = decimals > 0 ? targetVal.toFixed(decimals) : String(Math.round(targetVal));
        return;
      }

      el.textContent = decimals > 0 ? (0).toFixed(decimals) : '0';
      const startTime = performance.now() + delayMs;

      function tick(now) {
        if (token !== animToken) return;
        if (now < startTime) {
          const id = requestAnimationFrame(tick);
          activeRafIds.push(id);
          return;
        }

        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = targetVal * eased;

        el.textContent = decimals > 0 ? current.toFixed(decimals) : String(Math.round(current));

        if (progress < 1) {
          const id = requestAnimationFrame(tick);
          activeRafIds.push(id);
        } else {
          el.textContent = decimals > 0 ? targetVal.toFixed(decimals) : String(Math.round(targetVal));
        }
      }

      const id = requestAnimationFrame(tick);
      activeRafIds.push(id);
    }

    function renderTableAnimated(rows, token) {
      elTableBody.innerHTML = '';

      rows.forEach((r, idx) => {
        const tr = document.createElement('tr');
        tr.style.animationDelay = `${idx * 70}ms`;

        const tdN = document.createElement('td');
        tdN.className = 'cell-n';
        tdN.textContent = r.n.toLocaleString('id-ID');

        const tdIter = document.createElement('td');
        tdIter.className = 'cell-iter';

        const tdRec = document.createElement('td');
        tdRec.className = 'cell-rec';

        const tdSteps = document.createElement('td');

        tr.appendChild(tdN);
        tr.appendChild(tdIter);
        tr.appendChild(tdRec);
        tr.appendChild(tdSteps);
        elTableBody.appendChild(tr);

        const rowDelay = idx * 70;
        animateCounter(tdIter, r.iterUs, 3, rowDelay, 520, token);
        animateCounter(tdRec, r.recUs, 3, rowDelay, 520, token);
        animateCounter(tdSteps, r.steps, 0, rowDelay, 420, token);
      });
    }

    function animatePolyline(lineEl, delayMs) {
      if (!lineEl || prefersReducedMotion()) return;
      if (typeof lineEl.getTotalLength !== 'function') return;

      const totalLen = lineEl.getTotalLength();
      if (!Number.isFinite(totalLen) || totalLen <= 0) return;

      lineEl.style.transition = 'none';
      lineEl.style.strokeDasharray = `${totalLen}`;
      lineEl.style.strokeDashoffset = `${totalLen}`;
      // Paksa reflow agar posisi awal dashoffset terbaca sebelum transisi
      lineEl.getBoundingClientRect();

      setTimeout(() => {
        lineEl.style.transition = 'stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1)';
        lineEl.style.strokeDashoffset = '0';
      }, delayMs);
    }

    function renderChartAnimated(rows, useIter, useRec) {
      const width = 760;
      const height = 280;
      const padLeft = 62;
      const padRight = 24;
      const padTop = 20;
      const padBottom = 48;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;

      let maxY = 0;
      rows.forEach((r) => {
        if (r.iterUs !== null && r.iterUs > maxY) maxY = r.iterUs;
        if (r.recUs !== null && r.recUs > maxY) maxY = r.recUs;
      });
      maxY = maxY > 0 ? maxY * 1.2 : 1;

      const getX = (i) => (rows.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (rows.length - 1)) * plotW);
      const getY = (val) => padTop + plotH - (val / maxY) * plotH;

      let gridSvg = '';
      for (let g = 0; g <= 4; g++) {
        const val = (maxY / 4) * g;
        const y = getY(val);
        gridSvg += `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="var(--card-border)" stroke-dasharray="3 3" />
          <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${val.toFixed(2)}</text>
        `;
      }

      let xLabelsSvg = '';
      rows.forEach((r, i) => {
        xLabelsSvg += `
          <text x="${getX(i)}" y="${height - padBottom + 18}" text-anchor="middle" font-size="12" fill="var(--muted)">${r.n}</text>
        `;
      });

      let linesSvg = '';
      let dotsSvg = '';

      if (useIter) {
        if (rows.length > 1) {
          const pts = rows.map((r, i) => `${getX(i)},${getY(r.iterUs)}`).join(' ');
          linesSvg += `<polyline id="line-iter" class="chart-line" fill="none" stroke="var(--chart-1)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />`;
        }
        rows.forEach((r, i) => {
          const delay = 100 + i * 85;
          dotsSvg += `<circle class="chart-dot" style="animation-delay:${delay}ms" data-label="Iteratif (N=${r.n.toLocaleString('id-ID')})" data-val="${r.iterUs.toFixed(3)} µs" cx="${getX(i)}" cy="${getY(r.iterUs)}" r="4.5" fill="var(--chart-1)" stroke="var(--card)" stroke-width="1.5" />`;
        });
      }

      if (useRec) {
        if (rows.length > 1) {
          const pts = rows.map((r, i) => `${getX(i)},${getY(r.recUs)}`).join(' ');
          linesSvg += `<polyline id="line-rec" class="chart-line" fill="none" stroke="var(--chart-2)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />`;
        }
        rows.forEach((r, i) => {
          const delay = 200 + i * 85;
          dotsSvg += `<circle class="chart-dot" style="animation-delay:${delay}ms" data-label="Rekursif (N=${r.n.toLocaleString('id-ID')})" data-val="${r.recUs.toFixed(3)} µs" cx="${getX(i)}" cy="${getY(r.recUs)}" r="4.5" fill="var(--chart-2)" stroke="var(--card)" stroke-width="1.5" />`;
        });
      }

      elChartContainer.innerHTML = `
        <svg id="bench-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik Running Time Binary Search">
          ${gridSvg}
          <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${height - padBottom}" stroke="var(--border)" stroke-width="1.5" />
          <line x1="${padLeft}" y1="${height - padBottom}" x2="${width - padRight}" y2="${height - padBottom}" stroke="var(--border)" stroke-width="1.5" />
          ${xLabelsSvg}
          <text x="${padLeft + plotW / 2}" y="${height - 8}" text-anchor="middle" font-size="12" fill="var(--muted)">Ukuran Input (N)</text>
          <text x="16" y="${padTop + plotH / 2}" text-anchor="middle" font-size="12" fill="var(--muted)" transform="rotate(-90 16 ${padTop + plotH / 2})">Waktu (µs)</text>
          ${linesSvg}
          ${dotsSvg}
        </svg>
      `;

      // Animasi garis meluncur
      if (useIter && rows.length > 1) {
        animatePolyline(document.getElementById('line-iter'), 20);
      }
      if (useRec && rows.length > 1) {
        animatePolyline(document.getElementById('line-rec'), 140);
      }

      // Tooltip interaktif
      elChartTooltip.classList.add('hidden');
      elChartContainer.querySelectorAll('.chart-dot').forEach((pt) => {
        pt.addEventListener('mouseenter', () => {
          elChartTooltip.textContent = `${pt.getAttribute('data-label')}: ${pt.getAttribute('data-val')}`;
          elChartTooltip.classList.remove('hidden');
        });
        pt.addEventListener('mousemove', (e) => {
          const rect = elChartContainer.parentElement.getBoundingClientRect();
          const maxLeft = Math.max(8, rect.width - 185);
          elChartTooltip.style.left = `${Math.min(maxLeft, Math.max(8, e.clientX - rect.left + 12))}px`;
          elChartTooltip.style.top = `${Math.max(8, e.clientY - rect.top - 36)}px`;
        });
        pt.addEventListener('mouseleave', () => {
          elChartTooltip.classList.add('hidden');
        });
      });
    }

    function runAnalysis() {
      cancelRunningAnimations();
      const myToken = animToken;

      const key = elKey.value;
      const method = elMethod.value;
      const scenario = elScenario.value;
      const arr = key === 'date' ? activeDataset.byDate : activeDataset.byClose;

      const parsed = parseInputSizes(elSizes.value, arr.length);
      showNotice(parsed.warning);
      const sizes = parsed.sizes;

      const useIter = method === 'both' || method === 'iter';
      const useRec = method === 'both' || method === 'rec';

      elLegendIter.classList.toggle('hidden', !useIter);
      elLegendRec.classList.toggle('hidden', !useRec);

      const rows = sizes.map((n) => {
        const iterRes = useIter ? measureScenario(arr, key, n, scenario, 'iter') : null;
        const recRes = useRec ? measureScenario(arr, key, n, scenario, 'rec') : null;
        return {
          n,
          iterUs: iterRes ? iterRes.avgUs : null,
          recUs: recRes ? recRes.avgUs : null,
          steps: iterRes ? iterRes.steps : recRes.steps
        };
      });

      const scenarioText = scenario === 'worst' ? 'Worst Case' : scenario === 'best' ? 'Best Case' : 'Average Case';
      const keyText = key === 'date' ? 'Date' : 'Close';
      elTableMeta.textContent = `Skenario: ${scenarioText} · Key: ${keyText} · K = ${K_RUNS.toLocaleString('id-ID')}`;

      renderChartAnimated(rows, useIter, useRec);
      renderTableAnimated(rows, myToken);
    }

    // Ekspor Grafik PNG Resolusi Tinggi (2x) untuk Poster
    function exportChartPng() {
      const svgEl = document.getElementById('bench-svg');
      if (!svgEl) return;

      const styles = getComputedStyle(document.documentElement);
      const resolveVar = (val) => {
        if (!val) return val;
        return val.replace(/var\((--[^)]+)\)/g, (_, name) => styles.getPropertyValue(name).trim() || '#000000');
      };

      const clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', '760');
      clone.setAttribute('height', '280');

      const bgColor = styles.getPropertyValue('--card').trim() || '#ffffff';
      const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bgRect.setAttribute('x', '0');
      bgRect.setAttribute('y', '0');
      bgRect.setAttribute('width', '760');
      bgRect.setAttribute('height', '280');
      bgRect.setAttribute('fill', bgColor);
      clone.insertBefore(bgRect, clone.firstChild);

      clone.querySelectorAll('*').forEach((node) => {
        ['stroke', 'fill'].forEach((attr) => {
          const raw = node.getAttribute(attr);
          if (raw && raw.includes('var(')) {
            node.setAttribute(attr, resolveVar(raw));
          }
        });
        if (node.tagName.toLowerCase() === 'text') {
          node.setAttribute('font-family', 'Segoe UI, Roboto, Arial, sans-serif');
        }
        node.removeAttribute('style');
        node.removeAttribute('class');
      });

      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(clone);
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const img = new Image();
      img.onload = () => {
        const scale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = 760 * scale;
        canvas.height = 280 * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        const link = document.createElement('a');
        link.download = 'grafik-binary-search.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
      };
      img.src = url;
    }

    // Event Upload CSV & Reset Sampel
    elCsvInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = parseStockCsv(String(reader.result || ''));
          activeDataset = {
            name: file.name,
            byDate: parsed.byDate,
            byClose: parsed.byClose
          };
          elSizes.value = buildDefaultSizes(parsed.byDate.length);
          elBtnResetSample.classList.remove('hidden');
          updateSubtitle();
          showNotice('');
          runAnalysis();
        } catch (err) {
          showNotice(err && err.message ? err.message : 'Gagal membaca file CSV.');
        } finally {
          elCsvInput.value = '';
        }
      };
      reader.readAsText(file);
    });

    elBtnResetSample.addEventListener('click', () => {
      activeDataset = {
        name: 'Data Sampel AAPL',
        byDate: sampleData.byDate,
        byClose: sampleData.byClose
      };
      elSizes.value = '10, 100, 500, 1000, 5000, 10000';
      elBtnResetSample.classList.add('hidden');
      updateSubtitle();
      showNotice('');
      runAnalysis();
    });

    // Toggle Tema Terang / Gelap
    elBtnTheme.addEventListener('click', () => {
      const root = document.documentElement;
      const isDark = root.getAttribute('data-theme') === 'dark';
      root.setAttribute('data-theme', isDark ? 'light' : 'dark');
      elBtnTheme.textContent = isDark ? 'Mode Gelap' : 'Mode Terang';
    });

    elKey.addEventListener('change', runAnalysis);
    elMethod.addEventListener('change', runAnalysis);
    elScenario.addEventListener('change', runAnalysis);
    elBtnAnalyze.addEventListener('click', runAnalysis);
    elBtnExportPng.addEventListener('click', exportChartPng);

    // Jalankan otomatis saat halaman dibuka
    updateSubtitle();
    runAnalysis();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      generateSampleDataset,
      parseStockCsv,
      binarySearchIterative,
      binarySearchRecursive,
      buildDefaultSizes,
      parseInputSizes
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
