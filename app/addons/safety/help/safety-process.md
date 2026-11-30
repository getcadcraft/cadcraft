---
title: Safety and requirements: process packs, reviews, zones and the handbook parts count
summary: Work through a process checklist, ask for a review of a baseline with files, draw the zones and conduits of an industrial system, and count failure rates from the public MIL-HDBK-217F tables.
section: tasks
order: 3
keywords: process pack, checklist, work product, automotive, airborne software, airborne hardware, review, sign-off, baseline, review record, zones, conduits, security level, foundational requirement, MIL-HDBK-217F, parts count, failure rate, environment, quality factor
---

## Process packs

Open the **Process packs** tab and choose a pack: automotive, airborne software or airborne hardware. Each lists the work products of that kind of process by phase, in our own words. For each one choose **Done**, **Not applicable** or leave it **Open**, and add a note. The mark is yours. The column **What the safety file shows** only says whether the file holds the thing the item names, for example a test for every requirement. A work product marked done that the file does not show is listed above the table.

The packs do not reproduce any standard and do not make a project compliant. Someone who holds the standard should compare the list with it.

## Reviews

1. On the **History** tab take a baseline of the file.
2. On the **Reviews** tab choose the baseline, name the review and type the reviewers as `Ana:safety, Bo:test`. Add a question mark after a name for a reviewer who is not required.
3. **Save the review record** and send the file, or put it in a team folder.
4. A reviewer opens it in their own copy with **Open a review record**, chooses a decision, types a comment, and presses **Add my decision and save**. They send the file back.
5. You open each returned file with **Open a review record**. The decisions are added to the review.

A review is approved when every required reviewer's latest decision is approved. It stays current while the file still equals the baseline; after any later change it shows as out of date. Each decision carries a fingerprint that shows it was not edited. It is not an electronic signature.

## Zones and conduits

Open **Zones and conduits**. Add the zones, then the assets and the conduits between zones. A zone's **Target levels** and **Achieved levels** are seven numbers from 0 to 4 for the seven foundational requirements, with a dash for none. A conduit's **Capability** is typed the same way. The picture shows the zones on a ring; a zone with a gap and a conduit that is too weak are drawn in amber. The checks list unzoned assets, empty zones, broken conduits, gaps and weak conduits.

## Handbook parts count

On the **Failure rates** tab, open **Handbook parts count**. Choose the environment, then for each line pick a part class and quantity, and a quality level where the class has one. For a part that is not in the list type your own rate in failures per million hours. The total, the failure rate in FIT and the mean time between failures follow. The rates are from MIL-HDBK-217F, Appendix A, a public-domain US government document; only 27 part classes are in, and resistor and capacitor rows were not compared with the later notices.
