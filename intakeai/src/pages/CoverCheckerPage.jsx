import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, CheckCircle, XCircle, AlertCircle, Info, RefreshCw, FileText, Copy, Check, Tag } from 'lucide-react';
import QRCode from 'qrcode';
import { CHECKER_REWARD_CODE } from '../data/discount-codes.js';

// ─── Platform specs ────────────────────────────────────────────────────────────
const PLATFORMS = [
  {
    id: 'kdp', name: 'Amazon KDP', abbr: 'KDP', color: '#FF9900',
    types: ['ebook', 'paperback', 'hardcover'],
    ebook: { minW: 1000, minH: 1600, recW: 2560, recH: 4096, ratio: 1.6, ratioTol: 0.1, fmts: 'JPEG · TIFF' },
    print: { bleed: 0.125, safety: 0.25, minDPI: 300, minPg: 24, maxPg: 828,
             spine: { white: 0.002252, cream: 0.0025 }, hardAdd: 0.06, fmts: 'PDF · JPEG' },
  },
  {
    id: 'ingram', name: 'IngramSpark', abbr: 'Ingram', color: '#1565C0',
    types: ['ebook', 'paperback', 'hardcover'],
    ebook: { minW: 1600, minH: 2400, recW: 2400, recH: 3600, ratio: 1.5, ratioTol: 0.08, fmts: 'JPEG' },
    print: { bleed: 0.125, safety: 0.25, minDPI: 300, minPg: 24, maxPg: 1000,
             spine: { white: 0.002252, cream: 0.0025 }, hardAdd: 0.0625, fmts: 'PDF/X-1a', note: 'CMYK recommended' },
  },
  {
    id: 'lulu', name: 'Lulu', abbr: 'Lulu', color: '#8B6BE2',
    types: ['ebook', 'paperback'],
    ebook: { minW: 1600, minH: 2400, recW: 2400, recH: 3600, ratio: 1.5, ratioTol: 0.08, fmts: 'JPEG · PNG' },
    print: { bleed: 0.125, safety: 0.25, minDPI: 300, minPg: 24,
             spine: { white: 0.002252, cream: 0.0025, color: 0.004 }, fmts: 'PDF' },
  },
  {
    id: 'bnpress', name: 'B&N Press', abbr: 'B&N', color: '#1E3A5F',
    types: ['ebook', 'paperback'],
    ebook: { minW: 1400, minH: 1960, recW: 2800, recH: 3920, ratio: 1.4, ratioTol: 0.12, fmts: 'JPEG' },
    print: { bleed: 0.125, safety: 0.25, minDPI: 300, minPg: 24,
             spine: { white: 0.002252, cream: 0.0025 }, fmts: 'PDF' },
  },
  {
    id: 'kobo', name: 'Kobo Writing Life', abbr: 'Kobo', color: '#E83030',
    types: ['ebook'],
    ebook: { minW: 1600, minH: 2400, recW: 2400, recH: 3600, ratio: 1.5, ratioTol: 0.08, fmts: 'JPEG' },
  },
  {
    id: 'd2d', name: 'Draft2Digital', abbr: 'D2D', color: '#2196F3',
    types: ['ebook'],
    ebook: { minW: 1400, minH: 2100, recW: 2800, recH: 4200, ratio: 1.5, ratioTol: 0.1, fmts: 'JPEG · PNG' },
  },
  {
    id: 'bookbaby', name: 'BookBaby', abbr: 'BookBaby', color: '#FF5722',
    types: ['ebook', 'paperback'],
    ebook: { minW: 1600, minH: 2400, recW: 2400, recH: 3600, ratio: 1.5, ratioTol: 0.08, fmts: 'JPEG · PNG' },
    print: { bleed: 0.125, safety: 0.25, minDPI: 300, minPg: 24,
             spine: { white: 0.002252, cream: 0.0025 }, fmts: 'PDF', note: 'CMYK recommended' },
  },
  {
    id: 'acx', name: 'ACX Audiobook', abbr: 'ACX', color: '#FF6B35',
    types: ['audiobook'],
    audiobook: { minW: 2400, minH: 2400, recW: 3000, recH: 3000, ratio: 1.0, ratioTol: 0.02, fmts: 'JPEG · PNG', maxMB: 5 },
  },
];

const TRIM_SIZES = [
  { id: '5x8',       label: '5" × 8"',         w: 5,    h: 8    },
  { id: '5.06x7.81', label: '5.06" × 7.81"',  w: 5.06, h: 7.81 },
  { id: '5.25x8',    label: '5.25" × 8"',      w: 5.25, h: 8    },
  { id: '5.5x8.5',   label: '5.5" × 8.5"',     w: 5.5,  h: 8.5  },
  { id: '6x9',       label: '6" × 9" ★',       w: 6,    h: 9    },
  { id: '6.14x9.21', label: '6.14" × 9.21"',  w: 6.14, h: 9.21 },
  { id: '6.69x9.61', label: '6.69" × 9.61"',  w: 6.69, h: 9.61 },
  { id: '7x10',      label: '7" × 10"',         w: 7,    h: 10   },
  { id: '8x10',      label: '8" × 10"',         w: 8,    h: 10   },
  { id: '8.5x11',    label: '8.5" × 11"',       w: 8.5,  h: 11   },
];

// ─── Spine + full cover dimensions ────────────────────────────────────────────
function calcPrint(platform, trimId, pages, paper, coverType) {
  const spec = platform.print;
  const trim = TRIM_SIZES.find(t => t.id === trimId);
  if (!trim) return null;
  const factor = spec.spine[paper] ?? spec.spine.white;
  let spine = pages * factor;
  if (coverType === 'hardcover' && spec.hardAdd) spine += spec.hardAdd;
  const fullW = trim.w * 2 + spine + spec.bleed * 2;
  const fullH = trim.h + spec.bleed * 2;
  return {
    spine, fullW, fullH, trim,
    bleed: spec.bleed, safety: spec.safety,
    reqW: Math.ceil(fullW * 300),
    reqH: Math.ceil(fullH * 300),
    minPages: spec.minPg,
    maxPages: spec.maxPg,
    note: spec.note,
    fmts: spec.fmts,
  };
}

// ─── Run checks ───────────────────────────────────────────────────────────────
function runChecks(imgW, imgH, coverType, platform, printDims, pages) {
  const checks = [];

  if (coverType === 'ebook') {
    const spec = platform.ebook;
    if (!spec) {
      checks.push({ id: 'no_ebook', label: 'eBook not supported', pass: false, detail: `${platform.name} does not offer eBook publishing.` });
      return checks;
    }

    checks.push({
      id: 'min_size',
      label: 'Minimum dimensions',
      pass: imgW >= spec.minW && imgH >= spec.minH,
      detail: imgW >= spec.minW && imgH >= spec.minH
        ? `${imgW} × ${imgH} px — meets ${spec.minW} × ${spec.minH} minimum`
        : `${imgW} × ${imgH} px — requires at least ${spec.minW} × ${spec.minH} px`,
    });

    const ratio = imgH / imgW;
    const ratioOk = Math.abs(ratio - spec.ratio) <= spec.ratioTol;
    checks.push({
      id: 'aspect_ratio',
      label: 'Aspect ratio',
      pass: ratioOk,
      detail: ratioOk
        ? `${ratio.toFixed(3)} — within ${spec.ratio} ± ${spec.ratioTol} target`
        : `${ratio.toFixed(3)} — should be close to ${spec.ratio} (± ${spec.ratioTol}). Current: ${imgW}:${imgH}`,
    });

    const recOk = imgW >= spec.recW && imgH >= spec.recH;
    checks.push({
      id: 'recommended_size',
      label: 'Recommended size',
      pass: recOk,
      advisory: true,
      detail: recOk
        ? `${imgW} × ${imgH} px — meets recommended ${spec.recW} × ${spec.recH}`
        : `Consider ${spec.recW} × ${spec.recH} px for best display quality. Current: ${imgW} × ${imgH}`,
    });

    checks.push({
      id: 'formats',
      label: 'Accepted formats',
      pass: true,
      advisory: true,
      detail: `Accepted: ${spec.fmts}`,
    });

  } else if (coverType === 'audiobook') {
    const spec = platform.audiobook;
    if (!spec) {
      checks.push({ id: 'no_audio', label: 'Audiobook not supported', pass: false, detail: `${platform.name} does not offer audiobook publishing.` });
      return checks;
    }

    checks.push({
      id: 'square',
      label: 'Square format required',
      pass: imgW === imgH,
      detail: imgW === imgH
        ? `${imgW} × ${imgH} px — square`
        : `${imgW} × ${imgH} px — ACX requires a square image (1:1 ratio)`,
    });

    checks.push({
      id: 'min_size',
      label: 'Minimum dimensions',
      pass: imgW >= spec.minW && imgH >= spec.minH,
      detail: imgW >= spec.minW && imgH >= spec.minH
        ? `${imgW} × ${imgH} px — meets ${spec.minW} × ${spec.minH} minimum`
        : `${imgW} × ${imgH} px — requires at least ${spec.minW} × ${spec.minH} px`,
    });

    const recOk = imgW >= spec.recW && imgH >= spec.recH;
    checks.push({
      id: 'recommended_size',
      label: 'Recommended size',
      pass: recOk,
      advisory: true,
      detail: recOk
        ? `${imgW} × ${imgH} px — meets recommended ${spec.recW} × ${spec.recH}`
        : `Consider ${spec.recW} × ${spec.recH} px for best quality`,
    });

  } else {
    // print (paperback / hardcover)
    if (!platform.print) {
      checks.push({ id: 'no_print', label: `${coverType === 'hardcover' ? 'Hardcover' : 'Paperback'} not supported`, pass: false, detail: `${platform.name} does not offer this print format.` });
      return checks;
    }
    if (!printDims) {
      checks.push({ id: 'config', label: 'Configuration needed', pass: false, advisory: true, detail: 'Enter trim size and page count to see print checks.' });
      return checks;
    }

    const spec = platform.print;
    const { reqW, reqH, fullW, fullH, spine, bleed, safety, trim } = printDims;

    checks.push({
      id: 'full_width',
      label: 'Full wrap width',
      pass: imgW >= reqW,
      detail: imgW >= reqW
        ? `${imgW} px — meets ${reqW} px requirement (${fullW.toFixed(3)}" × 300 DPI)`
        : `${imgW} px — need ${reqW} px. Full wrap = ${fullW.toFixed(3)}" at 300 DPI`,
    });

    checks.push({
      id: 'full_height',
      label: 'Full wrap height',
      pass: imgH >= reqH,
      detail: imgH >= reqH
        ? `${imgH} px — meets ${reqH} px requirement (${fullH.toFixed(3)}" × 300 DPI)`
        : `${imgH} px — need ${reqH} px. Full wrap height = ${fullH.toFixed(3)}" at 300 DPI`,
    });

    const effDPIW = imgW / fullW;
    const effDPIH = imgH / fullH;
    const effDPI = Math.min(effDPIW, effDPIH);
    checks.push({
      id: 'dpi',
      label: `Effective DPI (min ${spec.minDPI})`,
      pass: effDPI >= spec.minDPI,
      detail: `${Math.round(effDPI)} DPI — ${effDPI >= spec.minDPI ? 'meets' : 'below'} ${spec.minDPI} DPI minimum`,
    });

    checks.push({
      id: 'spine',
      label: 'Spine width',
      pass: true,
      advisory: true,
      detail: `Calculated spine: ${spine.toFixed(4)}" (${Math.round(spine * 300)} px at 300 DPI)`,
    });

    if (pages < printDims.minPages) {
      checks.push({
        id: 'min_pages',
        label: 'Minimum page count',
        pass: false,
        detail: `${pages} pages — ${platform.name} requires at least ${printDims.minPages} pages`,
      });
    } else {
      checks.push({
        id: 'min_pages',
        label: 'Page count',
        pass: true,
        detail: `${pages} pages — within range`,
      });
    }

    if (spec.note) {
      checks.push({
        id: 'note',
        label: 'Platform note',
        pass: true,
        advisory: true,
        detail: spec.note,
      });
    }
  }

  return checks;
}

// ─── Canvas preview ───────────────────────────────────────────────────────────
function drawPreview(canvas, imgEl, coverType, printDims) {
  const ctx = canvas.getContext('2d');
  const CW = canvas.width;
  const CH = canvas.height;

  ctx.clearRect(0, 0, CW, CH);
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, CW, CH);

  if (!imgEl) return;

  if (coverType === 'ebook' || coverType === 'audiobook' || !printDims) {
    // Simple single cover display
    const pad = 24;
    const maxW = CW - pad * 2;
    const maxH = CH - pad * 2;
    const scale = Math.min(maxW / imgEl.naturalWidth, maxH / imgEl.naturalHeight);
    const dw = imgEl.naturalWidth * scale;
    const dh = imgEl.naturalHeight * scale;
    const dx = (CW - dw) / 2;
    const dy = (CH - dh) / 2;
    ctx.drawImage(imgEl, dx, dy, dw, dh);

    // subtle border
    ctx.strokeStyle = 'rgba(139,92,246,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx, dy, dw, dh);
    return;
  }

  // ── Print full-wrap preview ────────────────────────────────────────────────
  const { fullW, fullH, spine, bleed, safety, trim } = printDims;
  const pad = 20;
  const legendH = 48;
  const availW = CW - pad * 2;
  const availH = CH - pad * 2 - legendH;
  const scale = Math.min(availW / fullW, availH / fullH);

  const dw = fullW * scale;
  const dh = fullH * scale;
  const ox = (CW - dw) / 2;
  const oy = pad;

  // draw image
  ctx.drawImage(imgEl, ox, oy, dw, dh);

  const bleedPx = bleed * scale;
  const safePx = safety * scale;
  const spinePx = spine * scale;
  const trimWPx = trim.w * scale;
  const trimHPx = trim.h * scale;
  const spineX = ox + bleedPx + trimWPx;

  // ── bleed overlay (semi-transparent red on edges) ──────────────────────────
  ctx.fillStyle = 'rgba(220,38,38,0.35)';
  // left bleed
  ctx.fillRect(ox, oy, bleedPx, dh);
  // right bleed
  ctx.fillRect(ox + dw - bleedPx, oy, bleedPx, dh);
  // top bleed
  ctx.fillRect(ox + bleedPx, oy, dw - bleedPx * 2, bleedPx);
  // bottom bleed
  ctx.fillRect(ox + bleedPx, oy + dh - bleedPx, dw - bleedPx * 2, bleedPx);

  // ── spine overlay (teal) ───────────────────────────────────────────────────
  ctx.fillStyle = 'rgba(20,184,166,0.3)';
  ctx.fillRect(spineX, oy, spinePx, dh);
  ctx.strokeStyle = 'rgba(20,184,166,0.9)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(spineX, oy, spinePx, dh);

  // ── safety zone dashed outlines ───────────────────────────────────────────
  ctx.strokeStyle = 'rgba(250,204,21,0.9)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  // back cover safety
  ctx.strokeRect(ox + bleedPx + safePx, oy + bleedPx + safePx,
    trimWPx - safePx * 2, trimHPx - safePx * 2);
  // front cover safety
  ctx.strokeRect(spineX + spinePx + safePx, oy + bleedPx + safePx,
    trimWPx - safePx * 2, trimHPx - safePx * 2);
  ctx.setLineDash([]);

  // ── section labels ────────────────────────────────────────────────────────
  ctx.font = `bold ${Math.max(9, Math.round(10 * scale / 0.03))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const labelY = oy + dh / 2;
  ctx.fillText('BACK', ox + bleedPx + trimWPx / 2, labelY);
  ctx.fillText('FRONT', spineX + spinePx + trimWPx / 2, labelY);
  if (spinePx > 16) {
    ctx.save();
    ctx.translate(spineX + spinePx / 2, labelY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('SPINE', 0, 0);
    ctx.restore();
  }

  // ── legend bar ───────────────────────────────────────────────────────────
  const ly = oy + dh + 10;
  const items = [
    { color: 'rgba(220,38,38,0.6)', label: 'Bleed zone' },
    { color: 'rgba(20,184,166,0.6)', label: 'Spine' },
    { color: 'rgba(250,204,21,0.8)', label: 'Safety margin', dashed: true },
  ];
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  let lx = ox;
  items.forEach(item => {
    ctx.fillStyle = item.color;
    ctx.fillRect(lx, ly + 4, 16, 12);
    if (item.dashed) {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(lx, ly + 4, 16, 12);
      ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(item.label, lx + 20, ly + 14);
    lx += item.label.length * 7 + 32;
  });
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function CoverCheckerPage() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const imgRef = useRef(null);

  const [activePlatform, setActivePlatform] = useState(PLATFORMS[0]);
  const [coverType, setCoverType] = useState('ebook');
  const [trimId, setTrimId] = useState('6x9');
  const [pages, setPages] = useState(250);
  const [paper, setPaper] = useState('white');
  const [imgFile, setImgFile] = useState(null);
  const [imgDims, setImgDims] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [printDims, setPrintDims] = useState(null);
  const [checks, setChecks] = useState([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const orderUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/cover-order?code=${CHECKER_REWARD_CODE}`
    : `/cover-order?code=${CHECKER_REWARD_CODE}`;

  useEffect(() => {
    QRCode.toDataURL(orderUrl, { width: 200, margin: 1, color: { dark: '#c4b5fd', light: '#0f0f1a' } })
      .then(url => setQrDataUrl(url))
      .catch(() => {});
  }, [orderUrl]);

  function copyCode() {
    navigator.clipboard.writeText(CHECKER_REWARD_CODE).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // Update available cover types when platform changes
  useEffect(() => {
    if (!activePlatform.types.includes(coverType)) {
      setCoverType(activePlatform.types[0]);
    }
  }, [activePlatform]);

  // Recalculate print dims
  useEffect(() => {
    if ((coverType === 'paperback' || coverType === 'hardcover') && activePlatform.print) {
      setPrintDims(calcPrint(activePlatform, trimId, pages, paper, coverType));
    } else {
      setPrintDims(null);
    }
  }, [activePlatform, coverType, trimId, pages, paper]);

  // Re-run checks when anything changes
  useEffect(() => {
    if (!imgDims) { setChecks([]); return; }
    setChecks(runChecks(imgDims.w, imgDims.h, coverType, activePlatform, printDims, pages));
  }, [imgDims, coverType, activePlatform, printDims, pages]);

  // Redraw canvas
  useEffect(() => {
    if (!canvasRef.current) return;
    drawPreview(canvasRef.current, imgRef.current, coverType, printDims);
  }, [imgDims, coverType, printDims]);

  const loadImage = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setImgFile(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setImgDims({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    loadImage(file);
  }, [loadImage]);

  const handleFileChange = (e) => loadImage(e.target.files[0]);

  const passCount = checks.filter(c => c.pass && !c.advisory).length;
  const failCount = checks.filter(c => !c.pass && !c.advisory).length;
  const realChecks = checks.filter(c => !c.advisory);

  const isPrintType = coverType === 'paperback' || coverType === 'hardcover';

  // ── Report generator ────────────────────────────────────────────────────────
  const generateReport = () => {
    if (!imgDims || !imgFile) return;

    // Grab cover thumbnail from canvas as data URI
    let thumbDataUrl = '';
    if (canvasRef.current) {
      const tc = document.createElement('canvas');
      tc.width = 320; tc.height = 180;
      const tctx = tc.getContext('2d');
      tctx.drawImage(canvasRef.current, 0, 0, 320, 180);
      thumbDataUrl = tc.toDataURL('image/jpeg', 0.82);
    }

    // Build all-platform summary
    const allPlatformRows = PLATFORMS.map(p => {
      if (!p.types.includes(coverType)) return null;
      const pd = (coverType === 'paperback' || coverType === 'hardcover') && p.print
        ? calcPrint(p, trimId, pages, paper, coverType) : null;
      const pc = runChecks(imgDims.w, imgDims.h, coverType, p, pd, pages);
      const fails = pc.filter(c => !c.pass && !c.advisory).length;
      const total = pc.filter(c => !c.advisory).length;
      const passes = pc.filter(c => c.pass && !c.advisory).length;
      return { platform: p, fails, passes, total };
    }).filter(Boolean);

    const coverTypeFmt = coverType === 'ebook' ? 'eBook' : coverType === 'audiobook' ? 'Audiobook' : coverType.charAt(0).toUpperCase() + coverType.slice(1);
    const trim = TRIM_SIZES.find(t => t.id === trimId);
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const statusIcon = (pass, advisory) => {
      if (advisory) return pass ? '&#9432;' : '&#9888;';
      return pass ? '&#10003;' : '&#10007;';
    };
    const statusColor = (pass, advisory) => {
      if (advisory) return pass ? '#2563eb' : '#d97706';
      return pass ? '#16a34a' : '#dc2626';
    };

    const checksHtml = checks.map(c => `
      <tr>
        <td style="padding:7px 10px; border-bottom:1px solid #e5e7eb;">
          <span style="color:${statusColor(c.pass, c.advisory)}; font-size:14px; font-weight:700;">${statusIcon(c.pass, c.advisory)}</span>
        </td>
        <td style="padding:7px 10px; border-bottom:1px solid #e5e7eb; font-weight:600; font-size:13px; color:#111827;">
          ${c.label}${c.advisory ? ' <span style="font-size:11px;color:#9ca3af;font-weight:400">(advisory)</span>' : ''}
        </td>
        <td style="padding:7px 10px; border-bottom:1px solid #e5e7eb; font-size:12px; color:#374151;">${c.detail}</td>
      </tr>`).join('');

    const allPlatformHtml = allPlatformRows.map(row => `
      <tr>
        <td style="padding:7px 10px; border-bottom:1px solid #e5e7eb;">
          <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${row.platform.color};margin-right:6px;vertical-align:middle;"></span>
          <strong style="font-size:13px;">${row.platform.name}</strong>
        </td>
        <td style="padding:7px 10px; border-bottom:1px solid #e5e7eb; text-align:center;">
          ${row.total === 0
            ? '<span style="color:#9ca3af;font-size:12px;">N/A</span>'
            : row.fails === 0
              ? `<span style="color:#16a34a;font-weight:700;">&#10003; Pass</span>`
              : `<span style="color:#dc2626;font-weight:700;">&#10007; ${row.fails} issue${row.fails > 1 ? 's' : ''}</span>`
          }
        </td>
        <td style="padding:7px 10px; border-bottom:1px solid #e5e7eb; font-size:12px; color:#374151;">
          ${row.total > 0 ? `${row.passes}/${row.total} checks passed` : 'Cover type not available on this platform'}
        </td>
      </tr>`).join('');

    const printDimsHtml = printDims ? `
      <div style="margin:16px 0; padding:14px 18px; background:#f5f3ff; border:1px solid #c4b5fd; border-radius:8px;">
        <div style="font-weight:700; font-size:12px; color:#6d28d9; text-transform:uppercase; letter-spacing:.06em; margin-bottom:10px;">Print Dimensions</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:12px;">
          <div><span style="color:#6b7280;">Trim size:</span> <strong>${trim ? trim.label : trimId}</strong></div>
          <div><span style="color:#6b7280;">Pages:</span> <strong>${pages} (${paper} paper)</strong></div>
          <div><span style="color:#6b7280;">Spine width:</span> <strong>${printDims.spine.toFixed(4)}"</strong></div>
          <div><span style="color:#6b7280;">Full wrap:</span> <strong>${printDims.fullW.toFixed(3)}" &times; ${printDims.fullH.toFixed(3)}"</strong></div>
          <div><span style="color:#6b7280;">Required pixels:</span> <strong style="color:#7c3aed;">${printDims.reqW} &times; ${printDims.reqH} px</strong></div>
          <div><span style="color:#6b7280;">Bleed:</span> <strong>${printDims.bleed}" all sides</strong></div>
        </div>
        ${printDims.note ? `<div style="margin-top:8px;font-size:11px;color:#b45309;">&#9432; ${printDims.note}</div>` : ''}
      </div>` : '';

    const overallPass = allPlatformRows.filter(r => r.total > 0 && r.fails === 0).length;
    const overallFail = allPlatformRows.filter(r => r.total > 0 && r.fails > 0).length;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cover Spec Report — ${imgFile.name}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; background: #fff; }
  @media print {
    .no-print { display: none !important; }
    body { font-size: 12px; }
    .page-break { page-break-before: always; }
  }
  .container { max-width: 820px; margin: 0 auto; padding: 32px 24px; }
  h2 { font-size: 15px; font-weight: 700; color: #111827; margin-bottom: 10px; border-bottom: 2px solid #8b5cf6; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  th { background: #f3f4f6; padding: 8px 10px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #374151; border-bottom: 2px solid #d1d5db; }
  .print-btn { display: inline-block; padding: 10px 24px; background: #7c3aed; color: white; border: none; border-radius: 8px; font-size: 14px; font-weight: 700; cursor: pointer; margin-right: 10px; }
  .print-btn:hover { background: #6d28d9; }
</style>
</head>
<body>
<div class="container">

  <!-- Header -->
  <div style="display:flex; align-items:flex-start; justify-content:space-between; margin-bottom:28px; padding-bottom:20px; border-bottom:3px solid #8b5cf6;">
    <div>
      <div style="font-size:11px; font-weight:800; letter-spacing:.12em; text-transform:uppercase; color:#8b5cf6; margin-bottom:4px;">BrantVale House Covers &amp; More</div>
      <div style="font-size:24px; font-weight:900; color:#111827; line-height:1.1;">Cover Spec Report</div>
      <div style="font-size:13px; color:#6b7280; margin-top:4px;">${dateStr} at ${timeStr}</div>
    </div>
    <div style="text-align:right; font-size:12px; color:#6b7280;">
      <div style="font-size:11px; color:#9ca3af;">brantvale.com</div>
      <div>(512) 676-8893</div>
    </div>
  </div>

  <!-- Action bar -->
  <div class="no-print" style="margin-bottom:24px; display:flex; gap:8px; flex-wrap:wrap;">
    <button class="print-btn" onclick="window.print()">&#128438; Print / Save as PDF</button>
    <span style="font-size:13px; color:#6b7280; align-self:center;">Use your browser's Print dialog to save as PDF and share with your customer.</span>
  </div>

  <!-- Summary banner -->
  <div style="display:flex; gap:12px; margin-bottom:24px; flex-wrap:wrap;">
    <div style="flex:1; min-width:160px; padding:14px 18px; border-radius:10px; background:${failCount === 0 && realChecks.length > 0 ? '#f0fdf4' : '#fef2f2'}; border:1px solid ${failCount === 0 && realChecks.length > 0 ? '#86efac' : '#fca5a5'};">
      <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:${failCount === 0 && realChecks.length > 0 ? '#16a34a' : '#dc2626'}; margin-bottom:4px;">${activePlatform.name} Result</div>
      <div style="font-size:22px; font-weight:900; color:${failCount === 0 && realChecks.length > 0 ? '#16a34a' : '#dc2626'};">${failCount === 0 && realChecks.length > 0 ? '&#10003; Passes' : failCount + ' Issue' + (failCount !== 1 ? 's' : '')}</div>
      <div style="font-size:12px; color:#6b7280;">${passCount} of ${realChecks.length} checks passed</div>
    </div>
    <div style="flex:1; min-width:160px; padding:14px 18px; border-radius:10px; background:#f5f3ff; border:1px solid #c4b5fd;">
      <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:#7c3aed; margin-bottom:4px;">All Platforms</div>
      <div style="font-size:22px; font-weight:900; color:#7c3aed;">${overallPass} / ${overallPass + overallFail}</div>
      <div style="font-size:12px; color:#6b7280;">platforms pass for ${coverTypeFmt}</div>
    </div>
    <div style="flex:1; min-width:160px; padding:14px 18px; border-radius:10px; background:#f9fafb; border:1px solid #e5e7eb;">
      <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:#374151; margin-bottom:4px;">Cover File</div>
      <div style="font-size:14px; font-weight:700; color:#111827; word-break:break-all;">${imgFile.name}</div>
      <div style="font-size:12px; color:#6b7280;">${imgDims.w} &times; ${imgDims.h} px &nbsp;&middot;&nbsp; ${(imgFile.size / 1024 / 1024).toFixed(2)} MB</div>
    </div>
  </div>

  <!-- Preview image -->
  ${thumbDataUrl ? `<div style="margin-bottom:24px;">
    <img src="${thumbDataUrl}" alt="Cover preview" style="width:100%; max-height:220px; object-fit:contain; border-radius:8px; border:1px solid #e5e7eb; background:#f9fafb;" />
  </div>` : ''}

  <!-- Config -->
  <div style="margin-bottom:20px; padding:14px 18px; background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px;">
    <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:#6b7280; margin-bottom:8px;">Configuration</div>
    <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; font-size:13px;">
      <div><span style="color:#9ca3af;">Platform:</span> <strong>${activePlatform.name}</strong></div>
      <div><span style="color:#9ca3af;">Cover type:</span> <strong>${coverTypeFmt}</strong></div>
      <div><span style="color:#9ca3af;">Image size:</span> <strong>${imgDims.w} &times; ${imgDims.h} px</strong></div>
      ${isPrintType ? `<div><span style="color:#9ca3af;">Trim size:</span> <strong>${trim ? trim.label : trimId}</strong></div>` : ''}
      ${isPrintType ? `<div><span style="color:#9ca3af;">Pages:</span> <strong>${pages}</strong></div>` : ''}
      ${isPrintType ? `<div><span style="color:#9ca3af;">Paper:</span> <strong>${paper.charAt(0).toUpperCase() + paper.slice(1)}</strong></div>` : ''}
    </div>
  </div>

  ${printDimsHtml}

  <!-- Detailed checks -->
  <h2>${activePlatform.name} — Detailed Results</h2>
  <table>
    <thead><tr><th style="width:36px;"></th><th>Check</th><th>Details</th></tr></thead>
    <tbody>${checksHtml}</tbody>
  </table>

  <!-- All platforms summary -->
  <h2>All Platforms — ${coverTypeFmt} Summary</h2>
  <table>
    <thead><tr><th>Platform</th><th style="width:120px; text-align:center;">Result</th><th>Notes</th></tr></thead>
    <tbody>${allPlatformHtml}</tbody>
  </table>

  <!-- Recommendations -->
  ${failCount > 0 ? `
  <div style="margin-top:24px; padding:16px 20px; background:#fffbeb; border:1px solid #fcd34d; border-radius:8px;">
    <div style="font-weight:700; color:#92400e; margin-bottom:8px;">&#9888; What to fix for ${activePlatform.name}</div>
    <ul style="font-size:13px; color:#78350f; padding-left:18px; line-height:1.7;">
      ${checks.filter(c => !c.pass && !c.advisory).map(c => `<li><strong>${c.label}:</strong> ${c.detail}</li>`).join('')}
    </ul>
  </div>` : `
  <div style="margin-top:24px; padding:16px 20px; background:#f0fdf4; border:1px solid #86efac; border-radius:8px;">
    <div style="font-weight:700; color:#166534; margin-bottom:4px;">&#10003; Your cover meets all ${activePlatform.name} requirements</div>
    <div style="font-size:13px; color:#15803d;">This cover is ready to upload to ${activePlatform.name} as a ${coverTypeFmt} cover.</div>
  </div>`}

  <!-- Footer -->
  <div style="margin-top:36px; padding-top:16px; border-top:1px solid #e5e7eb; font-size:11px; color:#9ca3af; display:flex; justify-content:space-between;">
    <span>BrantVale House Covers &amp; More &nbsp;&middot;&nbsp; (512) 676-8893 &nbsp;&middot;&nbsp; brantvale.com</span>
    <span>Generated ${dateStr} ${timeStr}</span>
  </div>

</div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=700');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-violet-900/40 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-4">
          <button
            onClick={() => navigate('/house-covers')}
            className="flex items-center gap-2 text-violet-400 hover:text-violet-300 transition-colors text-sm"
          >
            <ArrowLeft size={16} />
            House Covers
          </button>
          <div className="h-5 w-px bg-violet-800/60" />
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">Cover Checker</h1>
            <p className="text-xs text-violet-400">Verify specs across 8 publishing platforms</p>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 flex gap-6 flex-col lg:flex-row">
        {/* ── Left Panel ──────────────────────────────────────────────────── */}
        <div className="w-full lg:w-80 xl:w-96 flex-shrink-0 space-y-5">

          {/* Platform grid */}
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Publishing Platform</h2>
            <div className="grid grid-cols-2 gap-2">
              {PLATFORMS.map(p => (
                <button
                  key={p.id}
                  onClick={() => setActivePlatform(p)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    activePlatform.id === p.id
                      ? 'border-violet-500 bg-violet-500/10 text-white'
                      : 'border-gray-700 bg-gray-800/50 text-gray-400 hover:border-gray-600 hover:text-gray-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="truncate">{p.abbr}</span>
                </button>
              ))}
            </div>

            {/* Platform full name */}
            <div
              className="mt-3 px-3 py-2 rounded-lg text-sm font-semibold text-center"
              style={{ backgroundColor: activePlatform.color + '22', color: activePlatform.color }}
            >
              {activePlatform.name}
            </div>
          </div>

          {/* Cover type */}
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Cover Type</h2>
            <div className="flex gap-2 flex-wrap">
              {activePlatform.types.map(t => (
                <button
                  key={t}
                  onClick={() => setCoverType(t)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${
                    coverType === t
                      ? 'bg-violet-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                  }`}
                >
                  {t === 'ebook' ? 'eBook' : t === 'audiobook' ? 'Audiobook' : t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Print options (shown for paperback/hardcover) */}
          {isPrintType && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-4">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Print Options</h2>

              <div>
                <label className="block text-xs text-gray-400 mb-1.5">Trim Size</label>
                <select
                  value={trimId}
                  onChange={e => setTrimId(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                >
                  {TRIM_SIZES.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1.5">Page Count (interior)</label>
                <input
                  type="number"
                  min="1"
                  max="1200"
                  value={pages}
                  onChange={e => setPages(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1.5">Paper Color</label>
                <div className="flex gap-2">
                  {['white', 'cream'].map(c => (
                    <button
                      key={c}
                      onClick={() => setPaper(c)}
                      className={`flex-1 py-1.5 rounded-lg text-sm capitalize transition-all ${
                        paper === c ? 'bg-violet-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Calculated dims */}
          {printDims && (
            <div className="bg-gray-900 rounded-xl border border-violet-900/40 p-4">
              <h2 className="text-xs font-semibold text-violet-400 uppercase tracking-wider mb-3">Calculated Dimensions</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Spine width</span>
                  <span className="font-mono text-white">{printDims.spine.toFixed(4)}"</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Full wrap size</span>
                  <span className="font-mono text-white">{printDims.fullW.toFixed(3)}" × {printDims.fullH.toFixed(3)}"</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Required pixels</span>
                  <span className="font-mono text-violet-300">{printDims.reqW} × {printDims.reqH} px</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Bleed</span>
                  <span className="font-mono text-white">{printDims.bleed}" all sides</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Safety margin</span>
                  <span className="font-mono text-white">{printDims.safety}" inside trim</span>
                </div>
                {printDims.note && (
                  <div className="mt-2 flex items-start gap-2 text-amber-400 text-xs">
                    <Info size={12} className="mt-0.5 flex-shrink-0" />
                    {printDims.note}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* eBook spec summary */}
          {coverType === 'ebook' && activePlatform.ebook && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">eBook Specs</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Min size</span>
                  <span className="font-mono text-white">{activePlatform.ebook.minW} × {activePlatform.ebook.minH} px</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Recommended</span>
                  <span className="font-mono text-violet-300">{activePlatform.ebook.recW} × {activePlatform.ebook.recH} px</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Target ratio</span>
                  <span className="font-mono text-white">{activePlatform.ebook.ratio} h/w</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Formats</span>
                  <span className="text-white">{activePlatform.ebook.fmts}</span>
                </div>
              </div>
            </div>
          )}

          {/* Audiobook spec summary */}
          {coverType === 'audiobook' && activePlatform.audiobook && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Audiobook Specs</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Min size</span>
                  <span className="font-mono text-white">{activePlatform.audiobook.minW} × {activePlatform.audiobook.minH} px</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Recommended</span>
                  <span className="font-mono text-violet-300">{activePlatform.audiobook.recW} × {activePlatform.audiobook.recH} px</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Format</span>
                  <span className="text-white">Square (1:1)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">File types</span>
                  <span className="text-white">{activePlatform.audiobook.fmts}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Right Panel ─────────────────────────────────────────────────── */}
        <div className="flex-1 space-y-5">

          {/* Upload zone */}
          <div
            className={`relative rounded-xl border-2 border-dashed transition-all cursor-pointer ${
              isDragging
                ? 'border-violet-400 bg-violet-500/10'
                : imgFile
                  ? 'border-violet-700 bg-gray-900'
                  : 'border-gray-700 bg-gray-900 hover:border-violet-600 hover:bg-gray-800/50'
            }`}
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            {imgFile ? (
              <div className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-white">{imgFile.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {imgDims ? `${imgDims.w} × ${imgDims.h} px` : 'Loading…'}
                    {imgFile.size ? ` · ${(imgFile.size / 1024 / 1024).toFixed(2)} MB` : ''}
                  </p>
                </div>
                <button
                  onClick={e => { e.stopPropagation(); setImgFile(null); setImgDims(null); imgRef.current = null; setChecks([]); }}
                  className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            ) : (
              <div className="p-8 text-center">
                <Upload size={28} className="mx-auto text-violet-500 mb-3" />
                <p className="text-sm font-medium text-white">Drop your cover image here</p>
                <p className="text-xs text-gray-500 mt-1">or click to browse — JPEG, PNG, TIFF</p>
              </div>
            )}
          </div>

          {/* Canvas preview */}
          <div className={`bg-gray-950 rounded-xl border border-gray-800 overflow-hidden transition-all ${imgFile ? 'block' : 'hidden'}`}>
            <div className="px-4 py-2.5 border-b border-gray-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {isPrintType ? 'Full Wrap Preview' : 'Cover Preview'}
              </span>
              {isPrintType && (
                <span className="text-xs text-gray-500">Red = bleed · Teal = spine · Yellow = safety</span>
              )}
            </div>
            <div className="p-2">
              <canvas
                ref={canvasRef}
                width={860}
                height={440}
                className="w-full rounded-lg"
                style={{ background: '#0f0f1a' }}
              />
            </div>
          </div>

          {/* Results */}
          {imgDims && checks.length > 0 && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between">
                <div>
                  <span className="text-sm font-semibold text-white">{activePlatform.name} Results</span>
                  <span className="text-xs text-gray-500 ml-2 capitalize">— {coverType === 'ebook' ? 'eBook' : coverType}</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <button
                    onClick={generateReport}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-600 text-white text-xs font-semibold transition-colors"
                    title="Open printable report in new tab"
                  >
                    <FileText size={13} />
                    Print Report
                  </button>
                  {failCount === 0 && realChecks.length > 0 ? (
                    <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                      <CheckCircle size={15} /> All checks passed
                    </span>
                  ) : failCount > 0 ? (
                    <span className="flex items-center gap-1.5 text-red-400 font-semibold">
                      <XCircle size={15} /> {failCount} issue{failCount > 1 ? 's' : ''} found
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="divide-y divide-gray-800">
                {checks.map(check => (
                  <div
                    key={check.id}
                    className={`flex items-start gap-3 px-4 py-3 ${
                      check.advisory ? 'opacity-80' : ''
                    }`}
                  >
                    <div className="mt-0.5 flex-shrink-0">
                      {check.pass && !check.advisory && <CheckCircle size={16} className="text-emerald-400" />}
                      {check.pass && check.advisory && <Info size={16} className="text-blue-400" />}
                      {!check.pass && !check.advisory && <XCircle size={16} className="text-red-400" />}
                      {!check.pass && check.advisory && <AlertCircle size={16} className="text-amber-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${
                        !check.pass && !check.advisory ? 'text-red-300'
                          : check.pass && !check.advisory ? 'text-emerald-300'
                          : check.advisory ? 'text-gray-300'
                          : 'text-amber-300'
                      }`}>
                        {check.label}
                        {check.advisory && <span className="ml-2 text-xs text-gray-500 font-normal">(advisory)</span>}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{check.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Checker reward — 10% off coupon */}
          {imgDims && checks.length > 0 && (
            <div className="bg-gray-900 rounded-xl border border-violet-700/50 p-5">
              <div className="flex items-center gap-2 mb-1">
                <Tag className="w-4 h-4 text-violet-400" />
                <p className="text-sm font-black text-white">You checked your own cover — here's 10% off</p>
              </div>
              <p className="text-xs text-gray-500 mb-4 ml-6">Use this code on any cover order — premade or custom. No restrictions.</p>
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                {/* Code + copy */}
                <div className="flex-1 flex items-center gap-3">
                  <div className="bg-gray-800 border border-violet-600/40 rounded-xl px-5 py-3 flex-1">
                    <p className="text-xs text-gray-500 mb-0.5 uppercase tracking-widest font-semibold">Discount Code</p>
                    <p className="text-2xl font-black text-violet-300 tracking-widest">{CHECKER_REWARD_CODE}</p>
                  </div>
                  <button
                    onClick={copyCode}
                    className={`flex flex-col items-center gap-1 px-4 py-3 rounded-xl border transition-all text-xs font-bold ${
                      copied
                        ? 'border-emerald-600 bg-emerald-900/30 text-emerald-300'
                        : 'border-violet-700 bg-violet-900/30 text-violet-300 hover:bg-violet-800/40'
                    }`}
                  >
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                {/* QR code */}
                {qrDataUrl && (
                  <div className="flex flex-col items-center gap-1.5">
                    <img src={qrDataUrl} alt="Scan to open order form with code applied" className="w-24 h-24 rounded-lg" />
                    <p className="text-[10px] text-gray-600 text-center leading-snug">Scan to open<br/>order form</p>
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-600 mt-3 ml-0">
                Applies at checkout on <a href="/cover-order" className="text-violet-500 hover:underline">brantvale.com/cover-order</a>
              </p>
            </div>
          )}

          {/* Empty state */}
          {!imgFile && (
            <div className="bg-gray-900/50 rounded-xl border border-gray-800/60 p-10 text-center">
              <div className="w-14 h-14 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mx-auto mb-4">
                <Upload size={22} className="text-violet-500" />
              </div>
              <h3 className="text-base font-semibold text-white mb-1">Upload a cover to begin</h3>
              <p className="text-sm text-gray-500 max-w-xs mx-auto">
                Select a platform and cover type on the left, then drop your image to check it against the platform's requirements.
              </p>
            </div>
          )}

          {/* Quick comparison chips */}
          {imgDims && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Quick Compare — All Platforms</h2>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map(p => {
                  if (!p.types.includes(coverType)) return null;
                  const pChecks = runChecks(imgDims.w, imgDims.h, coverType, p,
                    (coverType === 'paperback' || coverType === 'hardcover') && p.print
                      ? calcPrint(p, trimId, pages, paper, coverType)
                      : null,
                    pages
                  );
                  const pFail = pChecks.filter(c => !c.pass && !c.advisory).length;
                  const pPass = pChecks.filter(c => c.pass && !c.advisory).length;
                  const hasChecks = pChecks.filter(c => !c.advisory).length > 0;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setActivePlatform(p)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        activePlatform.id === p.id ? 'ring-2 ring-violet-500' : ''
                      } ${
                        !hasChecks ? 'border-gray-700 bg-gray-800 text-gray-500'
                          : pFail === 0 ? 'border-emerald-700 bg-emerald-900/30 text-emerald-300'
                          : 'border-red-800 bg-red-900/30 text-red-300'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.abbr}
                      {hasChecks && (
                        pFail === 0
                          ? <CheckCircle size={10} className="text-emerald-400" />
                          : <XCircle size={10} className="text-red-400" />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-gray-600 mt-2">Click any platform to see its full results above</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
