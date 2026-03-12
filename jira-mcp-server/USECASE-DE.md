# Matelio Nexus – Intelligenter Jira Support Agent

## Was ist das?

Der **Matelio Nexus Jira Support Agent** ist ein KI-gestütztes System, das eingehende Support-Tickets in Jira automatisch bearbeitet. Er kombiniert drei Matelio-Komponenten, um Support-Teams schneller und effizienter zu machen – ohne dass Mitarbeiter jedes Ticket manuell lesen, kategorisieren und beantworten müssen.

---

## Wie funktioniert es? (Einfach erklärt)

```
📩 Neues Support-Ticket kommt rein
        ↓
📚 Schritt 1: Wissenssuche (Matelio Cortex)
   "Haben wir das Problem schon einmal gelöst?"
        ↓
   ┌─────────────────────────────────┐
   │  Ja, sehr sicher (≥ 80%)       │ → ✅ Automatische Antwort im Ticket
   │                                 │ → 📢 Team wird informiert (Teams)
   └─────────────────────────────────┘
   ┌─────────────────────────────────┐
   │  Nein / Unsicher (< 80%)       │ → 🤖 KI erstellt Lösungsvorschlag
   │                                 │ → 👨‍💼 Mitarbeiter prüft & genehmigt
   └─────────────────────────────────┘
```

### Die drei Matelio-Komponenten

| Komponente | Aufgabe | Vergleich |
|------------|---------|-----------|
| **Matelio Cortex** | Durchsucht die firmeninterne Wissensdatenbank nach bekannten Lösungen | Wie ein erfahrener Kollege, der sofort die richtige FAQ kennt |
| **Matelio Helix** | Erstellt intelligente Lösungsvorschläge mit KI, wenn Cortex keine sichere Antwort hat | Wie ein Experte, der das Problem analysiert und eine Lösung formuliert |
| **Matelio Nexus** | Orchestriert den gesamten Ablauf und steuert die Zusammenarbeit aller Teile | Wie ein Teamleiter, der entscheidet wer was macht |

---

## Welches Problem löst es?

### Ohne Matelio Nexus (heute)
- 😫 Jedes Ticket wird manuell von einem Mitarbeiter gelesen
- ⏳ Einfache, wiederkehrende Fragen kosten genau so viel Zeit wie komplexe Probleme
- 🏷️ Tickets werden manuell kategorisiert und priorisiert – fehleranfällig und zeitaufwändig
- 📊 Keine einheitliche Qualität bei den Antworten
- 🕐 Kunden warten Stunden oder Tage auf eine Antwort

### Mit Matelio Nexus (Zukunft)
- ✅ **Bekannte Probleme werden sofort beantwortet** – ohne menschliches Zutun
- ⚡ **Antwortzeit von Stunden auf Sekunden** für häufige Fragen
- 🏷️ **Automatische Kategorisierung** – Tickets werden korrekt gelabelt und priorisiert
- 👨‍💼 **Mitarbeiter konzentrieren sich auf komplexe Fälle** – die KI übernimmt die Routine
- 📈 **Das System lernt dazu** – jede genehmigte Antwort wird zur Wissensdatenbank hinzugefügt

---

## Die wichtigsten Benefits

### 1. ⏱️ Drastisch schnellere Reaktionszeiten
Häufig gestellte Fragen werden **innerhalb von Sekunden** automatisch beantwortet. Kunden erhalten sofort eine qualifizierte Antwort, statt Stunden oder Tage zu warten.

### 2. 💰 Kosteneinsparung im Support
Durch die Automatisierung wiederkehrender Anfragen können Support-Mitarbeiter **bis zu 40–60% ihrer Zeit** für anspruchsvollere Aufgaben nutzen. Weniger Tickets = weniger Kosten pro Ticket.

### 3. 🎯 Gleichbleibend hohe Qualität
Jede automatische Antwort basiert auf der **geprüften Wissensdatenbank**. Keine inkonsistenten oder veralteten Informationen mehr – jeder Kunde erhält die gleiche, korrekte Antwort.

### 4. 🧠 Selbstlernendes System
Wenn ein Mitarbeiter einen KI-Vorschlag genehmigt, wird diese Lösung automatisch in die Wissensdatenbank aufgenommen. Das System wird **mit jeder gelösten Anfrage besser**.

### 5. 🔒 Mensch bleibt in der Kontrolle (Human-in-the-Loop)
Bei unsicheren Antworten entscheidet **immer ein Mensch**. Die KI macht Vorschläge – der Support-Mitarbeiter genehmigt oder lehnt ab. Es wird niemals eine unsichere Antwort automatisch versendet.

### 6. 📊 Bessere Datenqualität in Jira
Tickets werden automatisch mit **korrekten Labels, Kategorien und Prioritäten** versehen. Das verbessert Reporting, SLA-Tracking und die Ressourcenplanung.

### 7. 💬 Transparenz über Microsoft Teams
Das Support-Team erhält **Echtzeit-Benachrichtigungen** über alle automatischen Antworten und HITL-Anfragen direkt in Microsoft Teams. Volle Transparenz, ohne Jira ständig öffnen zu müssen.

---

## Für wen ist das gedacht?

| Zielgruppe | Nutzen |
|------------|--------|
| **Support-Teamleiter** | Bessere Auslastung des Teams, schnellere KPIs, weniger Rückstau |
| **Support-Mitarbeiter** | Weniger Routine, mehr Fokus auf spannende Fälle |
| **Kunden** | Schnellere Antworten, höhere Zufriedenheit |
| **Management** | Geringere Support-Kosten, messbare Automatisierung |
| **IT-Leitung** | Moderne, erweiterbare Architektur mit Azure AI |

---

## Technologie (Kurz & Einfach)

- **Wissensdatenbank:** Matelio Cortex (RAG-Technologie – sucht in Dokumenten nach Antworten)
- **KI-Modell:** Matelio Helix (Azure AI Foundry mit Llama-3.3-70B – versteht und formuliert Antworten)
- **Orchestrierung:** Matelio Nexus (n8n Workflow – steuert den Ablauf automatisch)
- **Ticketsystem:** Jira Cloud (REST API)
- **Kommunikation:** Microsoft Teams (Benachrichtigungen und Genehmigungen)

---

## Zusammenfassung

> **Matelio Nexus verwandelt Ihren Jira-Support von einem rein manuellen Prozess in einen intelligenten, KI-unterstützten Workflow – mit dem Menschen als finale Qualitätskontrolle.**

Bekannte Probleme werden sofort gelöst. Neue Probleme werden intelligent voranalysiert. Das Team wird entlastet. Die Kunden sind zufriedener. Und das System wird jeden Tag besser.

---

*Matelio Nexus – Jira Support Agent | Version 1.0 | März 2026*
