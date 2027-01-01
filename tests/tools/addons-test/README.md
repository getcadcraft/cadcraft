# Test add-ons

Small add-ons that the tests in `tests/bin` start through CadCraft's real add-on loader. Each folder is laid out like the app's own `addons/`: an `index.json` that lists the add-ons, and a folder with `addon.json` and `main.js` for each.

- `cadcraft/pipes` (`test.pipes`): hands its API object to the test. Used by `test-cadcraft-rulers.mjs`.
- `cadcraft-view/viewtest` (`test.viewtest`): a view listener, something drawn on the overlay, a pointer tool, and the command `VXRECT` that starts it. Used by `test-cadcraft-view-api.mjs`.
- `symbolsets/pid` and `symbolsets/electrical`: a few plain shapes under the names of P&ID and Electrical symbols, registered as those add-ons register theirs. Used by `test-cadcraft.mjs`.

They are for the tests only and are not part of the app.
