// AUTO-GENERATED from the bundled benchmark kit (public/media/benchmark-cases.json and
// public/media/estimates/*.json) so the workbench default cases match the inspection cards,
// PDF/JSON estimates and 30-second video to the penny. Regenerate with: node scripts/build-cases.mjs
import type { ClaimPacket, PriceBandCitation, VisualEvidenceItem } from "./types";

export const SAMPLE_CASES: ClaimPacket[] = [
  {
    "claimId": "CLM-2026-088412",
    "benchmarkCaseId": "case-clean",
    "title": "Clean Legitimate Claim — 2021 Toyota Camry SE",
    "scenario": "clean_claim",
    "vehicle": {
      "year": 2021,
      "make": "Toyota",
      "model": "Camry SE",
      "vin": "SYNTH-4T1G11AK0MU000001"
    },
    "incidentSummary": "Collision - backed into fixed post. Observed damage: Quarter panel, rear left (dent); Tail lamp, rear left (cracked lens). Observed undamaged: Rear bumper cover; Quarter panel, rear right; Front end / headlamps; Roof / hood.",
    "shopName": "Lakeshore Collision Center (synthetic)",
    "shopLocation": "Synthetic demo region",
    "estimateDate": "2026-12-11",
    "taxRate": 0,
    "claimedSubtotal": 1840,
    "claimedTotal": 1840,
    "inspectionCard": "/media/photos/case-clean-inspection-card.png",
    "estimatePdf": "/media/estimates/case-clean-estimate.pdf",
    "photos": [
      {
        "id": "P1",
        "label": "P1 · quarter panel, rear left: dent ~9 cm",
        "angle": "case-clean-photo-01-rl-quarter-dent",
        "url": "/media/photos/case-clean-photo-01-rl-quarter-dent.png",
        "caption": "quarter panel, rear left: dent ~9 cm (EXIF 2026-12-10 09:14:22)"
      },
      {
        "id": "P2",
        "label": "P2 · tail lamp, rear left: cracked lens",
        "angle": "case-clean-photo-02-rl-tail-lamp-crack",
        "url": "/media/photos/case-clean-photo-02-rl-tail-lamp-crack.png",
        "caption": "tail lamp, rear left: cracked lens (EXIF 2026-12-10 09:16:05)"
      },
      {
        "id": "P3",
        "label": "P3 · rear overview: bumper cover and RR quarter intact",
        "angle": "case-clean-photo-03-rear-overview",
        "url": "/media/photos/case-clean-photo-03-rear-overview.png",
        "caption": "rear overview: bumper cover and RR quarter intact (EXIF 2026-12-10 09:18:41)"
      }
    ],
    "lineItems": [
      {
        "id": "L1",
        "opCode": "QPNL-RL-RPR",
        "description": "Quarter panel, rear left - repair dent (metal work)",
        "category": "labor",
        "panel": "Quarter panel, rear left",
        "qty": 4.5,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 279,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L2",
        "opCode": "QPNL-RL-REF",
        "description": "Quarter panel, rear left - refinish",
        "category": "paint",
        "panel": "Quarter panel, rear left",
        "qty": 3.2,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 185.6,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L3",
        "opCode": "TLMP-RL-OEM",
        "description": "Tail lamp assembly, rear left (OEM)",
        "category": "part",
        "panel": "Tail lamp assembly, rear left (OEM)",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 286.4,
        "billedTotal": 286.4,
        "estimateCategory": "Parts"
      },
      {
        "id": "L4",
        "opCode": "TLMP-RL-RI",
        "description": "Tail lamp assembly, rear left - R&I",
        "category": "labor",
        "panel": "Tail lamp assembly, rear left",
        "qty": 0.5,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 31,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L5",
        "opCode": "BMP-RR-RI",
        "description": "Rear bumper cover - R&I for quarter panel access",
        "category": "labor",
        "panel": "Rear bumper cover",
        "qty": 1.8,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 111.6,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L6",
        "opCode": "QPNL-RL-BLND",
        "description": "Rear bumper cover - blend adjacent panel",
        "category": "paint",
        "panel": "Rear bumper cover",
        "qty": 1.4,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 81.2,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L7",
        "opCode": "MLDG-RL-QTR",
        "description": "Quarter panel moulding, rear left - replace",
        "category": "part",
        "panel": "Quarter panel moulding, rear left",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 74.25,
        "billedTotal": 92.85,
        "laborHours": 0.3,
        "laborRate": 62,
        "estimateCategory": "Parts"
      },
      {
        "id": "L8",
        "opCode": "MAT-PAINT",
        "description": "Paint & refinish materials",
        "category": "part",
        "panel": "Paint & refinish materials",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 148.6,
        "billedTotal": 148.6,
        "estimateCategory": "Materials"
      },
      {
        "id": "L9",
        "opCode": "CORR-PROT",
        "description": "Corrosion protection / cavity wax",
        "category": "part",
        "panel": "Corrosion protection / cavity wax",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 18.5,
        "billedTotal": 37.1,
        "laborHours": 0.3,
        "laborRate": 62,
        "estimateCategory": "Materials"
      },
      {
        "id": "L10",
        "opCode": "SCAN-POST",
        "description": "Post-repair diagnostic scan",
        "category": "diagnostic",
        "panel": "Post-repair diagnostic scan",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 95,
        "billedTotal": 95,
        "estimateCategory": "Sublet"
      },
      {
        "id": "L11",
        "opCode": "LMP-RR-AIM",
        "description": "Rear lamp aiming / electrical function check",
        "category": "labor",
        "panel": "Rear lamp aiming / electrical function check",
        "qty": 0.5,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 31,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L12",
        "opCode": "PNL-PULL",
        "description": "Setup & measure - quarter panel dent pull",
        "category": "labor",
        "panel": "Setup & measure",
        "qty": 2,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 124,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L13",
        "opCode": "TINT-CLR",
        "description": "Color tint & clear coat materials",
        "category": "part",
        "panel": "Color tint & clear coat materials",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 64.55,
        "billedTotal": 64.55,
        "estimateCategory": "Materials"
      },
      {
        "id": "L14",
        "opCode": "HAZ-WASTE",
        "description": "Hazardous waste & shop supplies",
        "category": "part",
        "panel": "Hazardous waste & shop supplies",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 32,
        "billedTotal": 32,
        "estimateCategory": "Materials"
      },
      {
        "id": "L15",
        "opCode": "WSTRIP-RL",
        "description": "Quarter glass weatherstrip, rear left - R&I",
        "category": "labor",
        "panel": "Quarter glass weatherstrip, rear left",
        "qty": 1,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L16",
        "opCode": "SUPPLY-MISC",
        "description": "Clips, retainers & masking supplies",
        "category": "part",
        "panel": "Clips, retainers & masking supplies",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 50,
        "billedTotal": 50,
        "estimateCategory": "Materials"
      },
      {
        "id": "L17",
        "opCode": "COVER-PROT",
        "description": "Cover vehicle / final detail & clean",
        "category": "labor",
        "panel": "Cover vehicle / final detail & clean",
        "qty": 1,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L18",
        "opCode": "FLEX-ADD",
        "description": "Flex additive & adhesion promoter",
        "category": "part",
        "panel": "Flex additive & adhesion promoter",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 66.1,
        "billedTotal": 66.1,
        "estimateCategory": "Materials"
      }
    ]
  },
  {
    "claimId": "CLM-2026-089037",
    "benchmarkCaseId": "case-planted-fraud",
    "title": "Planted-Fraud Claim — Phantom Part + Duplicate Labor + Inflated OEM Part — 2022 Honda CR-V EX",
    "scenario": "planted_fraud",
    "vehicle": {
      "year": 2022,
      "make": "Honda",
      "model": "CR-V EX",
      "vin": "SYNTH-2HKRW2H50NH000002"
    },
    "incidentSummary": "Collision - scraped fixed object while parking. Observed damage: Fender, front right (scrape); Headlamp, front right (surface scuff). Observed undamaged: Rear bumper cover; Rear parking sensors; Front bumper cover; Quarter panels / tail lamps; Roof / hood.",
    "shopName": "Northgate Auto Body (synthetic)",
    "shopLocation": "Synthetic demo region",
    "estimateDate": "2026-12-14",
    "taxRate": 0,
    "claimedSubtotal": 4315,
    "claimedTotal": 4315,
    "inspectionCard": "/media/photos/case-planted-fraud-inspection-card.png",
    "estimatePdf": "/media/estimates/case-planted-fraud-estimate.pdf",
    "photos": [
      {
        "id": "P1",
        "label": "P1 · fender, front right: scrape/abrasion ~30 cm",
        "angle": "case-planted-fraud-photo-01-fr-fender-scrape",
        "url": "/media/photos/case-planted-fraud-photo-01-fr-fender-scrape.png",
        "caption": "fender, front right: scrape/abrasion ~30 cm (EXIF 2026-12-13 15:42:10)"
      },
      {
        "id": "P2",
        "label": "P2 · headlamp, front right: surface scuff on lens",
        "angle": "case-planted-fraud-photo-02-fr-headlamp-scuffed",
        "url": "/media/photos/case-planted-fraud-photo-02-fr-headlamp-scuffed.png",
        "caption": "headlamp, front right: surface scuff on lens (EXIF 2026-12-13 15:43:37)"
      },
      {
        "id": "P3",
        "label": "P3 · rear bumper cover and 4 parking sensors intact, no damage",
        "angle": "case-planted-fraud-photo-03-rear-bumper-undamaged",
        "url": "/media/photos/case-planted-fraud-photo-03-rear-bumper-undamaged.png",
        "caption": "rear bumper cover and 4 parking sensors intact, no damage (EXIF 2026-12-13 15:47:02)"
      },
      {
        "id": "P4",
        "label": "P4 · front overview: bumper cover intact",
        "angle": "case-planted-fraud-photo-04-front-overview",
        "url": "/media/photos/case-planted-fraud-photo-04-front-overview.png",
        "caption": "front overview: bumper cover intact (EXIF 2026-12-13 15:48:20)"
      }
    ],
    "lineItems": [
      {
        "id": "L1",
        "opCode": "FNDR-FR-RPR",
        "description": "Fender, front right - repair scrape/abrasion",
        "category": "labor",
        "panel": "Fender, front right",
        "qty": 3,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 186,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L2",
        "opCode": "FNDR-FR-REF",
        "description": "Fender, front right - refinish",
        "category": "paint",
        "panel": "Fender, front right",
        "qty": 2.6,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 150.8,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L3",
        "opCode": "BMP-FR-RI",
        "description": "Front bumper cover - R&I",
        "category": "labor",
        "panel": "Front bumper cover",
        "qty": 3,
        "unit": "hrs",
        "unitPrice": 80,
        "billedTotal": 240,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L4",
        "opCode": "BMP-FR-RI",
        "description": "Front bumper cover - R&I",
        "category": "labor",
        "panel": "Front bumper cover",
        "qty": 3,
        "unit": "hrs",
        "unitPrice": 80,
        "billedTotal": 240,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L5",
        "opCode": "HLMP-FR-OEM",
        "description": "Headlamp assembly, front right (OEM)",
        "category": "part",
        "panel": "Headlamp assembly, front right (OEM)",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 1450,
        "billedTotal": 1450,
        "estimateCategory": "Parts"
      },
      {
        "id": "L6",
        "opCode": "HLMP-FR-RI",
        "description": "Headlamp assembly, front right - R&I",
        "category": "labor",
        "panel": "Headlamp assembly, front right",
        "qty": 0.6,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 37.2,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L7",
        "opCode": "PSNS-RR-OEM",
        "description": "Rear parking sensor, outer right - replace & program",
        "category": "part",
        "panel": "Rear parking sensor, outer right",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 548,
        "billedTotal": 685,
        "laborHours": 2,
        "laborRate": 68.5,
        "estimateCategory": "Parts"
      },
      {
        "id": "L8",
        "opCode": "BLND-DR-FR",
        "description": "Door, front right - blend adjacent panel",
        "category": "paint",
        "panel": "Door, front right",
        "qty": 1.5,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 87,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L9",
        "opCode": "MAT-PAINT",
        "description": "Paint & refinish materials",
        "category": "part",
        "panel": "Paint & refinish materials",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 132.4,
        "billedTotal": 132.4,
        "estimateCategory": "Materials"
      },
      {
        "id": "L10",
        "opCode": "SCAN-PRE",
        "description": "Pre-repair diagnostic scan",
        "category": "diagnostic",
        "panel": "Pre-repair diagnostic scan",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 95,
        "billedTotal": 95,
        "estimateCategory": "Sublet"
      },
      {
        "id": "L11",
        "opCode": "FNDR-FR-LINR",
        "description": "Fender liner, front right - R&I",
        "category": "labor",
        "panel": "Fender liner, front right",
        "qty": 1.2,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 74.4,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L12",
        "opCode": "BMP-FR-BLND",
        "description": "Front bumper cover - blend adjacent panel",
        "category": "paint",
        "panel": "Front bumper cover",
        "qty": 2.2,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 127.6,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L13",
        "opCode": "MLDG-FR-FNDR",
        "description": "Fender moulding / wheel opening, front right - replace",
        "category": "part",
        "panel": "Fender moulding / wheel opening, front right",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 68.5,
        "billedTotal": 93.3,
        "laborHours": 0.4,
        "laborRate": 62,
        "estimateCategory": "Parts"
      },
      {
        "id": "L14",
        "opCode": "SCAN-POST",
        "description": "Post-repair diagnostic scan",
        "category": "diagnostic",
        "panel": "Post-repair diagnostic scan",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 95,
        "billedTotal": 95,
        "estimateCategory": "Sublet"
      },
      {
        "id": "L15",
        "opCode": "CORR-PROT",
        "description": "Corrosion protection / cavity wax",
        "category": "part",
        "panel": "Corrosion protection / cavity wax",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 18.5,
        "billedTotal": 37.1,
        "laborHours": 0.3,
        "laborRate": 62,
        "estimateCategory": "Materials"
      },
      {
        "id": "L16",
        "opCode": "TINT-CLR",
        "description": "Color tint & clear coat materials",
        "category": "part",
        "panel": "Color tint & clear coat materials",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 58.3,
        "billedTotal": 58.3,
        "estimateCategory": "Materials"
      },
      {
        "id": "L17",
        "opCode": "COVER-PROT",
        "description": "Cover vehicle / final detail & clean",
        "category": "labor",
        "panel": "Cover vehicle / final detail & clean",
        "qty": 1,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L18",
        "opCode": "HAZ-WASTE",
        "description": "Hazardous waste & shop supplies",
        "category": "part",
        "panel": "Hazardous waste & shop supplies",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 32,
        "billedTotal": 32,
        "estimateCategory": "Materials"
      },
      {
        "id": "L19",
        "opCode": "ALIGN-CHK",
        "description": "Wheel alignment check (front right impact area)",
        "category": "sublet",
        "panel": "Wheel alignment check (front right impact area)",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 89.95,
        "billedTotal": 89.95,
        "estimateCategory": "Sublet"
      },
      {
        "id": "L20",
        "opCode": "SUPPLY-MISC",
        "description": "Clips, retainers & masking supplies",
        "category": "part",
        "panel": "Clips, retainers & masking supplies",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 94.35,
        "billedTotal": 94.35,
        "estimateCategory": "Materials"
      },
      {
        "id": "L21",
        "opCode": "FLEX-ADD",
        "description": "Flex additive & adhesion promoter",
        "category": "part",
        "panel": "Flex additive & adhesion promoter",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 63.6,
        "billedTotal": 63.6,
        "estimateCategory": "Materials"
      },
      {
        "id": "L22",
        "opCode": "FNDR-FR-EDGE",
        "description": "Fender, front right - edge chip repair & de-nib",
        "category": "labor",
        "panel": "Fender, front right",
        "qty": 1.5,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 93,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L23",
        "opCode": "LMP-FR-AIM",
        "description": "Headlamp aiming / electrical function check",
        "category": "labor",
        "panel": "Headlamp aiming / electrical function check",
        "qty": 1,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L24",
        "opCode": "MASK-JAMB",
        "description": "Mask jambs & openings",
        "category": "paint",
        "panel": "Mask jambs & openings",
        "qty": 0.5,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 29,
        "estimateCategory": "Refinish"
      }
    ]
  },
  {
    "claimId": "CLM-2026-089455",
    "benchmarkCaseId": "case-partial-evidence",
    "title": "Partial-Evidence Review — 2020 Subaru Outback Premium",
    "scenario": "partial_evidence",
    "vehicle": {
      "year": 2020,
      "make": "Subaru",
      "model": "Outback Premium",
      "vin": "SYNTH-4S4BTACC0L3000003"
    },
    "incidentSummary": "Comprehensive - hail. Observed damage: Hood (hail dents). Unverified areas: Roof panel (no submitted photo shows the roof).",
    "shopName": "Prairie Hail Repair Co. (synthetic)",
    "shopLocation": "Synthetic demo region",
    "estimateDate": "2026-12-17",
    "taxRate": 0,
    "claimedSubtotal": 3120,
    "claimedTotal": 3120,
    "inspectionCard": "/media/photos/case-partial-evidence-inspection-card.png",
    "estimatePdf": "/media/estimates/case-partial-evidence-estimate.pdf",
    "photos": [
      {
        "id": "P1",
        "label": "P1 · hood: hail dents (~22)",
        "angle": "case-partial-evidence-photo-01-hood-hail-dents",
        "url": "/media/photos/case-partial-evidence-photo-01-hood-hail-dents.png",
        "caption": "hood: hail dents (~22) (EXIF 2026-12-16 11:05:48)"
      },
      {
        "id": "P2",
        "label": "P2 · hood close-up: hail dents",
        "angle": "case-partial-evidence-photo-02-hood-closeup",
        "url": "/media/photos/case-partial-evidence-photo-02-hood-closeup.png",
        "caption": "hood close-up: hail dents (EXIF 2026-12-16 11:07:15)"
      },
      {
        "id": "P3",
        "label": "P3 · driver side profile: roof outside frame",
        "angle": "case-partial-evidence-photo-03-side-roof-out-of-frame",
        "url": "/media/photos/case-partial-evidence-photo-03-side-roof-out-of-frame.png",
        "caption": "driver side profile: roof outside frame (EXIF 2026-12-16 11:09:03)"
      }
    ],
    "lineItems": [
      {
        "id": "L1",
        "opCode": "HOOD-PDR",
        "description": "Hood - paintless dent repair, hail (approx. 22 dents)",
        "category": "labor",
        "panel": "Hood",
        "qty": 9.5,
        "unit": "hrs",
        "unitPrice": 75,
        "billedTotal": 712.5,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L2",
        "opCode": "HOOD-REF",
        "description": "Hood - refinish",
        "category": "paint",
        "panel": "Hood",
        "qty": 3.8,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 220.4,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L3",
        "opCode": "ROOF-PDR",
        "description": "Roof panel - paintless dent repair, hail (approx. 30 dents)",
        "category": "labor",
        "panel": "Roof panel",
        "qty": 14,
        "unit": "hrs",
        "unitPrice": 75,
        "billedTotal": 1050,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L4",
        "opCode": "ROOF-REF",
        "description": "Roof panel - refinish",
        "category": "paint",
        "panel": "Roof panel",
        "qty": 4.6,
        "unit": "hrs",
        "unitPrice": 58,
        "billedTotal": 266.8,
        "estimateCategory": "Refinish"
      },
      {
        "id": "L5",
        "opCode": "HDLNR-RI",
        "description": "Headliner - R&I for roof PDR access",
        "category": "labor",
        "panel": "Headliner",
        "qty": 3.2,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 198.4,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L6",
        "opCode": "MAT-PAINT",
        "description": "Paint & refinish materials",
        "category": "part",
        "panel": "Paint & refinish materials",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 176.3,
        "billedTotal": 176.3,
        "estimateCategory": "Materials"
      },
      {
        "id": "L7",
        "opCode": "SCAN-POST",
        "description": "Post-repair diagnostic scan",
        "category": "diagnostic",
        "panel": "Post-repair diagnostic scan",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 95,
        "billedTotal": 95,
        "estimateCategory": "Sublet"
      },
      {
        "id": "L8",
        "opCode": "HAZ-WASTE",
        "description": "Hazardous waste & shop supplies",
        "category": "part",
        "panel": "Hazardous waste & shop supplies",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 32,
        "billedTotal": 32,
        "estimateCategory": "Materials"
      },
      {
        "id": "L9",
        "opCode": "COVER-PROT",
        "description": "Cover vehicle / final detail & clean",
        "category": "labor",
        "panel": "Cover vehicle / final detail & clean",
        "qty": 1,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L10",
        "opCode": "ANT-ROOF",
        "description": "Roof antenna / shark fin - R&I",
        "category": "labor",
        "panel": "Roof antenna / shark fin",
        "qty": 0.5,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 31,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L11",
        "opCode": "RAIL-RF",
        "description": "Roof rail covers - R&I (both sides)",
        "category": "labor",
        "panel": "Roof rail covers",
        "qty": 1.2,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 74.4,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L12",
        "opCode": "SUPPLY-MISC",
        "description": "Clips, retainers & masking supplies",
        "category": "part",
        "panel": "Clips, retainers & masking supplies",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 46.6,
        "billedTotal": 46.6,
        "estimateCategory": "Materials"
      },
      {
        "id": "L13",
        "opCode": "WASH-INSP",
        "description": "Pre-inspection wash & hail mapping",
        "category": "labor",
        "panel": "Pre-inspection wash & hail mapping",
        "qty": 1,
        "unit": "hrs",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Body Labor"
      },
      {
        "id": "L14",
        "opCode": "FLEX-ADD",
        "description": "Flex additive & adhesion promoter",
        "category": "part",
        "panel": "Flex additive & adhesion promoter",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 30.6,
        "billedTotal": 30.6,
        "estimateCategory": "Materials"
      },
      {
        "id": "L15",
        "opCode": "SEAM-SEAL",
        "description": "Roof seam sealer touch-up",
        "category": "part",
        "panel": "Roof seam sealer touch-up",
        "qty": 1,
        "unit": "ea",
        "unitPrice": 62,
        "billedTotal": 62,
        "estimateCategory": "Materials"
      }
    ]
  }
];

export const DEMO_VISUAL_EVIDENCE: Record<string, VisualEvidenceItem[]> = {
  "CLM-2026-088412": [
    {
      "lineId": "L1",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Quarter panel, rear left - repair dent (metal work)",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L2",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Quarter panel, rear left - refinish",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L3",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Tail lamp assembly, rear left (OEM)",
      "photoId": "P2",
      "rationale": "Visible damage in P2 supports this line."
    },
    {
      "lineId": "L4",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Tail lamp assembly, rear left - R&I",
      "photoId": "P2",
      "rationale": "Visible damage in P2 supports this line."
    },
    {
      "lineId": "L5",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Rear bumper cover - R&I for quarter panel access",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L6",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Rear bumper cover - blend adjacent panel",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L7",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Quarter panel moulding, rear left - replace",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L8",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Paint & refinish materials",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L9",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Corrosion protection / cavity wax",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L10",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Post-repair diagnostic scan",
      "photoId": "P1",
      "rationale": "Visible damage in P1, P2 supports this line."
    },
    {
      "lineId": "L11",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Rear lamp aiming / electrical function check",
      "photoId": "P2",
      "rationale": "Visible damage in P2 supports this line."
    },
    {
      "lineId": "L12",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Setup & measure - quarter panel dent pull",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L13",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Color tint & clear coat materials",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L14",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Hazardous waste & shop supplies",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L15",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Quarter glass weatherstrip, rear left - R&I",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L16",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Clips, retainers & masking supplies",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L17",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Cover vehicle / final detail & clean",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L18",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Flex additive & adhesion promoter",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    }
  ],
  "CLM-2026-089037": [
    {
      "lineId": "L1",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Fender, front right - repair scrape/abrasion",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L2",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Fender, front right - refinish",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L3",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Front bumper cover - R&I",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L4",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Front bumper cover - R&I",
      "photoId": "P4",
      "rationale": "Operation itself is visually plausible; duplicate billing is caught deterministically against line 3."
    },
    {
      "lineId": "L5",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Headlamp assembly, front right (OEM)",
      "photoId": "P2",
      "rationale": "headlamp present with surface scuff; replacement supported, price is not; price audited separately against cited band."
    },
    {
      "lineId": "L6",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Headlamp assembly, front right - R&I",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L7",
      "visualStatus": "uncorroborated",
      "confidence": 0.97,
      "observedDamage": "rear bumper and parking sensors undamaged",
      "photoId": "P3",
      "rationale": "Rear parking sensor replacement billed, but no photo shows rear damage; P3 shows the rear bumper and all parking sensors intact."
    },
    {
      "lineId": "L8",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Door, front right - blend adjacent panel",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L9",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Paint & refinish materials",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L10",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Pre-repair diagnostic scan",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L11",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Fender liner, front right - R&I",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L12",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Front bumper cover - blend adjacent panel",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L13",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Fender moulding / wheel opening, front right - replace",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L14",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Post-repair diagnostic scan",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L15",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Corrosion protection / cavity wax",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L16",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Color tint & clear coat materials",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L17",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Cover vehicle / final detail & clean",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L18",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Hazardous waste & shop supplies",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L19",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Wheel alignment check (front right impact area)",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L20",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Clips, retainers & masking supplies",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L21",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Flex additive & adhesion promoter",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L22",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Fender, front right - edge chip repair & de-nib",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L23",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Headlamp aiming / electrical function check",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L24",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Mask jambs & openings",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    }
  ],
  "CLM-2026-089455": [
    {
      "lineId": "L1",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Hood - paintless dent repair, hail (approx. 22 dents)",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L2",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Hood - refinish",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L3",
      "visualStatus": "partial",
      "confidence": 0.55,
      "observedDamage": "Roof not visible in any submitted photo",
      "photoId": "P3",
      "rationale": "Roof panel hail PDR is billed, but no submitted photo shows the roof (P1/P2 show the hood; P3 side view has the roof out of frame)."
    },
    {
      "lineId": "L4",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Roof panel - refinish",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L5",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Headliner - R&I for roof PDR access",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L6",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Paint & refinish materials",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L7",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Post-repair diagnostic scan",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L8",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Hazardous waste & shop supplies",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L9",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Cover vehicle / final detail & clean",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L10",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Roof antenna / shark fin - R&I",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L11",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Roof rail covers - R&I (both sides)",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L12",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Clips, retainers & masking supplies",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L13",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Pre-inspection wash & hail mapping",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L14",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Flex additive & adhesion promoter",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    },
    {
      "lineId": "L15",
      "visualStatus": "corroborated",
      "confidence": 0.92,
      "observedDamage": "Roof seam sealer touch-up",
      "photoId": "P1",
      "rationale": "Visible damage in P1 supports this line."
    }
  ]
};

export const DEMO_PRICE_CITATIONS: Record<string, PriceBandCitation[]> = {
  "CLM-2026-088412": [
    {
      "lineId": "L3",
      "query": "Tail lamp assembly, rear left (OEM) reference price",
      "bandLow": 240,
      "bandHigh": 330,
      "currency": "USD",
      "unit": "ea",
      "sourceTitle": "Benchmark reference: OEM tail lamp assemblies, 2018-2023 midsize sedan (synthetic reference table)",
      "sourceUrl": "/media/benchmark-cases.json",
      "snippet": "Cited reference range $240.00-$330.00; billed $286.40.",
      "mode": "demo_cached_citations"
    }
  ],
  "CLM-2026-089037": [
    {
      "lineId": "L5",
      "query": "Headlamp assembly, front right (OEM) reference price",
      "bandLow": 520,
      "bandHigh": 690,
      "currency": "USD",
      "unit": "ea",
      "sourceTitle": "Benchmark reference: OEM headlamp assembly, 2017-2022 compact SUV (synthetic reference table)",
      "sourceUrl": "/media/benchmark-cases.json",
      "snippet": "Cited reference range $520.00-$690.00; billed $1,450.00.",
      "mode": "demo_cached_citations"
    }
  ],
  "CLM-2026-089455": []
};
