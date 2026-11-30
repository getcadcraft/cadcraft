---
title: Safety and requirements: FMEA, fault trees, FMEDA, failure rates and threats
summary: Fill in an FMEA sheet, build and solve a fault tree, get hardware metrics from a failure-mode table, roll up a parts list with your own failure rates, and keep a threat analysis with your own rating scales.
section: tasks
order: 2
keywords: FMEA, RPN, severity, occurrence, detection, fault tree, gate, basic event, minimal cut set, importance, Birnbaum, Fussell-Vesely, FMEDA, single-point fault metric, latent fault metric, PMHF, safe failure fraction, PFD, FIT, MTBF, parts list, threat, damage scenario, attack path, risk value, cybersecurity goal
---

## FMEA

Add a row for each failure mode and rate severity, occurrence and detection from 1 to 10, where 10 is worst. What each rating means is your team's own procedure. Type your **RPN limit** and **Severity limit**: a row at or above either is flagged, and a flagged row with no action is listed under **Checks**.

## Fault trees

1. Press **New tree**, or an **Example** to load a published textbook tree.
2. Under **Events and their data**, add each basic event with a probability, or a failure rate per hour with a time, or a failure rate with a test interval.
3. Under **Gates and basic events**, add gates and basic events. **Under** says which gate a row sits below; a basic event row points at one of the events. The same event used in two places is one event.

The tree is drawn as you type. Under it are the top event probability, the minimal cut sets and the importance of each event. A single event that brings the top event alone is named as a single point of failure. In CadCraft, **Draw the tree in the drawing** puts the tree in the drawing as lines and text on SAFETY-FT layers; it does not follow later changes, so draw it again.

Gates are AND, OR and k of n. Events are independent unless they are the same event.

## FMEDA

One row is one failure mode of one part. Give every row of a part the part's whole failure rate and the share this mode takes; the shares of a part should add to 100. Tick **Can violate the goal alone** for a mode that can violate the safety goal by itself and type the coverage of the mechanism that prevents it. Tick **With a second fault** for a mode that matters together with another fault and type the coverage against it staying hidden.

**Hardware metrics** shows the single-point fault metric, the latent fault metric, a PMHF estimate, the safe failure fraction and the probability of dangerous failure for one channel, each with the standard and clause it belongs to. No target is built in: type your project's targets under **Your targets**. The formulas come from public descriptions and were not checked against the standards themselves.

## Failure rates

Type your parts with a quantity and your own failure rate, or press **Open a parts list (CSV)**. The file needs a line of headings: a reference, a part, a quantity and a rate; a heading that says FIT or MTBF sets the unit. A part with no rate is left out of the total and named. No failure-rate data comes with the add-on.

## Threats

Work down the sections: assets, damage scenarios with an impact for each category, threat scenarios, and attack paths with a feasibility. The risk value is read from the matrix under **Rating scales and risk matrix**. The scales and the matrix belong to your project: the ones a new file starts with are placeholders, so replace them with your organization's own. Then choose a treatment for each threat scenario. A risk you reduce needs a cybersecurity goal; a risk you share or retain needs a claim.
