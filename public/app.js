(() => {
  const $ = (id) => document.getElementById(id);
  let activeClaimId = null;
  let uploadedPhotos = [];

  async function loadHealth() {
    try {
      const res = await fetch("/api/health");
      if (!res.ok) return;
      const data = await res.json();
      const wrap = $("health-badges");
      wrap.innerHTML = [
        '<span class="pill ' + (data.providers.nebius.configured ? "pill-green" : "pill-blue") + '">Nebius VL: ' + (data.providers.nebius.configured ? "LIVE" : "DEMO") + "</span>",
        '<span class="pill ' + (data.providers.tavily.configured ? "pill-green" : "pill-blue") + '">Tavily: ' + (data.providers.tavily.configured ? "LIVE" : "CACHED CITATIONS") + "</span>",
        '<span class="pill ' + (data.providers.composio.configured ? "pill-green" : "pill-amber") + '">Composio: ' + (data.providers.composio.configured ? "LIVE DRAFT" : "PREVIEW DRAFT") + "</span>",
      ].join("");
    } catch {
      // ignore
    }
  }

  async function runAudit(payload) {
    $("audit-error").classList.add("hidden");
    $("audit-loading").classList.remove("hidden");
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit request failed");
      renderAudit(data.packet, data.report);
    } catch (err) {
      $("audit-error").textContent = err instanceof Error ? err.message : String(err);
      $("audit-error").classList.remove("hidden");
    } finally {
      $("audit-loading").classList.add("hidden");
    }
  }

  function fmtUSD(n) {
    return "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAudit(packet, report) {
    activeClaimId = packet.claimId;
    $("audit-results").classList.remove("hidden");

    const verdictEl = $("kpi-verdict");
    verdictEl.textContent = report.verdict.replace("_", " ");
    verdictEl.style.color =
      report.verdict === "FLAGGED_FRAUD" ? "var(--red)" : report.verdict === "NEEDS_REVIEW" ? "var(--amber)" : "var(--green)";
    $("kpi-risk").textContent = "Risk Score: " + report.riskScore + " / 100";
    $("kpi-claimed").textContent = fmtUSD(report.totals.claimedSubtotal);
    $("kpi-recommended").textContent = "Verified payable: " + fmtUSD(report.totals.verifiedPayable != null ? report.totals.verifiedPayable : report.totals.recommendedSubtotal);
    $("kpi-recoverable").textContent = fmtUSD(report.totals.recoverableOverbilling);
    $("kpi-counts").textContent =
      report.totals.flaggedLineCount + " flagged · " + report.totals.reviewLineCount + " review · " + report.totals.verifiedLineCount + " verified";

    $("kpi-providers").innerHTML = [
      "<div><strong>Nebius VL:</strong> " + escapeHtml(report.providers.nebius.model) + " (" + report.providers.nebius.mode.toUpperCase() + ")</div>",
      "<div><strong>Tavily:</strong> " + report.providers.tavily.citationsCount + " cited bands (" + escapeHtml(report.providers.tavily.mode) + ")</div>",
      "<div><strong>Composio:</strong> " + escapeHtml(report.providers.composio.mode) + "</div>",
    ].join("");

    const v = packet.vehicle || {};
    $("claim-meta").textContent = packet.claimId + " · " + (v.year || "") + " " + (v.make || "") + " " + (v.model || "");

    const photos = packet.photos && packet.photos.length
      ? packet.photos
      : [{ id: "P-NONE", label: "No Photos Attached", url: "/media/photos/case-planted-fraud-photo-04-front-overview.png", caption: "Upload claim photos in custom mode for multimodal inspection." }];

    $("photo-evidence-grid").innerHTML = photos.map((p) => {
      const boxes = (p.annotations || []).map((a) =>
        '<div class="bbox ' + escapeHtml(a.status) + '" style="left:' + a.x + "%;top:" + a.y + "%;width:" + a.w + "%;height:" + a.h + '%;">' +
          '<span class="bbox-tag">' + escapeHtml(a.label) + "</span></div>"
      ).join("");
      const src = p.dataUrl || p.url || "/media/photos/case-planted-fraud-photo-04-front-overview.png";
      return '<div class="photo-card">' +
        '<div class="photo-stage"><img src="' + escapeHtml(src) + '" alt="' + escapeHtml(p.label) + '" />' + boxes + "</div>" +
        '<div class="photo-meta"><strong>' + escapeHtml(p.label) + "</strong><p>" + escapeHtml(p.caption) + "</p></div>" +
        "</div>";
    }).join("");

    $("findings-count").textContent = report.findings.length + " finding" + (report.findings.length === 1 ? "" : "s");
    if (report.findings.length === 0) {
      $("findings-list").innerHTML =
        '<div class="finding-card clean"><div class="finding-top"><span class="finding-title">All checks passed</span><span class="pill pill-green">CLEAR</span></div>' +
        '<p class="finding-detail">Every estimate line item is visually corroborated, mathematically exact, non-duplicative, and within cited market price bands.</p></div>';
    } else {
      $("findings-list").innerHTML = report.findings.map((f) => {
        const pillCls = f.severity === "medium" ? "pill-amber" : "pill-red";
        const pillTxt = f.dollarImpact > 0 ? "-" + fmtUSD(f.dollarImpact) : f.rule;
        const cite = f.citationUrl ? ' · <a href="' + escapeHtml(f.citationUrl) + '" target="_blank" rel="noopener noreferrer">Source</a>' : "";
        return '<div class="finding-card ' + escapeHtml(f.severity) + '">' +
          '<div class="finding-top"><span class="finding-title">' + escapeHtml(f.title) + '</span><span class="pill ' + pillCls + '">' + escapeHtml(pillTxt) + "</span></div>" +
          '<p class="finding-detail">' + escapeHtml(f.detail) + cite + "</p></div>";
      }).join("");
    }

    $("lines-tbody").innerHTML = report.lines.map((l) => {
      const rowClass = l.status === "flagged" ? "row-flagged" : l.status === "review" ? "row-review" : "";
      const visPill = l.visualStatus === "corroborated" ? "pill-green" : l.visualStatus === "uncorroborated" ? "pill-red" : "pill-amber";
      const stPill = l.status === "verified" ? "pill-green" : l.status === "flagged" ? "pill-red" : "pill-amber";
      const citeHtml = l.priceBand
        ? "<div>" + fmtUSD(l.priceBand.bandLow) + "–" + fmtUSD(l.priceBand.bandHigh) + "/" + escapeHtml(l.priceBand.unit) + "</div>" +
          '<a href="' + escapeHtml(l.priceBand.sourceUrl) + '" target="_blank" rel="noopener noreferrer" class="muted">' + escapeHtml(l.priceBand.sourceTitle) + "</a>"
        : '<span class="muted">—</span>';
      const mathNote = Math.abs(l.expectedTotal - l.billedTotal) > 0.01
        ? '<div class="text-red mono">Expected ' + fmtUSD(l.expectedTotal) + "</div>"
        : "";
      const recNote = l.recoverableAmount > 0 ? '<div class="text-red mono" style="margin-top:4px;">-' + fmtUSD(l.recoverableAmount) + "</div>" : "";
      return '<tr class="' + rowClass + '">' +
        '<td><div class="mono"><strong>' + escapeHtml(l.lineId) + '</strong></div><div class="mono muted">' + escapeHtml(l.opCode) + "</div></td>" +
        '<td><div><strong>' + escapeHtml(l.description) + '</strong></div><div class="muted">' + escapeHtml(l.panel) + " · " + escapeHtml(l.category) + "</div></td>" +
        '<td class="mono">' + escapeHtml(l.pricingLabel || (l.qty + " × " + fmtUSD(l.unitPrice))) + "</td>" +
        '<td class="mono"><strong>' + fmtUSD(l.billedTotal) + "</strong>" + mathNote + "</td>" +
        '<td><span class="pill ' + visPill + '">' + escapeHtml(l.visualStatus) + " (" + Math.round(l.visualConfidence * 100) + '%)</span><div class="muted" style="margin-top:4px;max-width:220px;">' + escapeHtml(l.visualRationale) + "</div></td>" +
        "<td>" + citeHtml + "</td>" +
        '<td><span class="pill ' + stPill + '">' + escapeHtml(l.status.toUpperCase()) + "</span>" + recNote + "</td>" +
        "</tr>";
    }).join("");

    $("draft-to").value = report.draftAuditNote.to;
    $("draft-subject").value = report.draftAuditNote.subject;
    $("draft-body").value = report.draftAuditNote.body;
    $("draft-approve-check").checked = false;
    $("save-draft-btn").disabled = true;
    $("draft-result").classList.add("hidden");
  }

  document.querySelectorAll(".case-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".case-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const scenario = tab.dataset.case;
      if (scenario === "custom") {
        $("custom-panel").classList.remove("hidden");
      } else {
        $("custom-panel").classList.add("hidden");
        runAudit({ caseId: scenario });
      }
    });
  });

  $("hero-try-fraud").addEventListener("click", () => {
    document.querySelectorAll(".case-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.case === "planted_fraud");
    });
    $("custom-panel").classList.add("hidden");
    $("workbench").scrollIntoView({ behavior: "smooth" });
    runAudit({ caseId: "planted_fraud" });
  });

  $("custom-photos").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    uploadedPhotos = [];
    $("custom-photo-preview").innerHTML = "";
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      uploadedPhotos.push({
        id: "UP-" + (i + 1),
        label: file.name,
        angle: "custom_upload",
        dataUrl,
        caption: "Uploaded photo: " + file.name,
      });
      const img = document.createElement("img");
      img.src = dataUrl;
      img.alt = file.name;
      $("custom-photo-preview").appendChild(img);
    }
  });

  $("run-custom-btn").addEventListener("click", () => {
    const raw = $("custom-estimate").value.trim();
    const incidentSummary = $("custom-summary").value.trim();
    if (raw.startsWith("{")) {
      try {
        const packet = JSON.parse(raw);
        if (uploadedPhotos.length) packet.photos = [...(packet.photos || []), ...uploadedPhotos];
        runAudit({ packet });
      } catch {
        $("audit-error").textContent = "Invalid JSON in custom estimate box.";
        $("audit-error").classList.remove("hidden");
      }
    } else {
      runAudit({ csv: raw, incidentSummary, photos: uploadedPhotos });
    }
  });

  $("draft-approve-check").addEventListener("change", (e) => {
    $("save-draft-btn").disabled = !e.target.checked;
  });

  $("save-draft-btn").addEventListener("click", async () => {
    $("save-draft-btn").disabled = true;
    try {
      const res = await fetch("/api/draft-note", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          claimId: activeClaimId || "CLM-CUSTOM",
          to: $("draft-to").value,
          subject: $("draft-subject").value,
          body: $("draft-body").value,
          approvedByHuman: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Draft creation failed");
      const d = data.draft;
      $("draft-result").innerHTML = "<strong>" + escapeHtml(d.mode.toUpperCase()) + "</strong> · Draft ID: <code>" + escapeHtml(d.draftId) + "</code> · Sent: <strong>false</strong><br/>" + escapeHtml(d.note);
      $("draft-result").classList.remove("hidden");
    } catch (err) {
      $("draft-result").textContent = err instanceof Error ? err.message : String(err);
      $("draft-result").classList.remove("hidden");
    } finally {
      $("save-draft-btn").disabled = !$("draft-approve-check").checked;
    }
  });

  loadHealth();
  runAudit({ caseId: "planted_fraud" });
})();
