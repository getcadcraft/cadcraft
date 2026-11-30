---
title: Safety and requirements: getting started
summary: Keep a safety file in your drawing or part: requirements linked to design, implementation, tests and results, FMEA, fault trees, an FMEDA, failure rates, a threat analysis, baselines and a change history. An aid, not an approval.
section: start
order: 1
keywords: safety, requirements, traceability, V model, coverage, gaps, ReqIF, FMEA, RPN, fault tree, cut sets, FMEDA, failure rate, FIT, MTBF, threat analysis, baseline, history, audit, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Safety and requirements** tab. The button with two arrows beside the name opens a large window; press it again to go back.
2. Press **Load the sample** to look around, or start empty.
3. On **Requirements**, add a requirement, a design, an implementation and a test. Under **Links**, say that the design satisfies the requirement, the implementation satisfies the design, and the test verifies the requirement.
4. Under **Test results**, pick the test, pick the outcome and press **Record the result**.
5. Read **Coverage** and **Gaps and checks**.

## Where the safety file is kept

The safety file is part of the drawing or part you have open and is saved with it. Every change you make in the panel is one undo step of the drawing or part. **Save the safety file** on the History tab writes a copy as a file of its own, and **Open a safety file** reads one back.

## Requirements down the V and back

A requirement is covered at a stage when it has a design that satisfies it, that design has an implementation, a test verifies the requirement, and each of its tests has a recorded result. A requirement with children is covered through them: it holds a stage only when every child does. The gaps list the missing links on the way down, and on the way back the designs, implementations and tests that are linked to nothing.

Removing an item retires it: it stays in the file, struck through, and can be put back.

**Open a ReqIF file** adds the requirements, their tree and their relations from another program's file. **Save as ReqIF** writes yours.

## History and baselines

Every change is written to the history with a name, the time and what changed. If you are signed in, the name is your account name; if not, type your name on the **History** tab. Each entry carries a hash of itself and of the entry before, so an entry that was edited, removed or moved shows as a broken chain.

**Take a baseline** records the state of every requirement, row and tree under a name. Later, the button beside the baseline lists what was added, changed and removed since.

## What it is not

It is an aid for engineers. It is not an approval, a certificate or a safety case, and it does not show that a product is safe, secure or compliant with a standard. Have a qualified engineer review the analysis and the results.
