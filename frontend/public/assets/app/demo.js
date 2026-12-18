"use strict";
  function openDemoModeModal() {
    const roleOrder = ["guest", "warga", "komunitas", "petugas", "admin"];
    openModal(
      "Mode Demo: Simulasi Peran",
      "Alat penguji & demo terpisah dari tampilan warga. Pilih peran untuk menguji kewenangan RBAC atau reset data awal.",
      `
        <form id="demo-role-form" class="field">
          <div class="demo-radio-list" role="radiogroup" aria-label="Pilih peran simulasi Mode Demo">
            ${roleOrder
              .map((rk) => {
                const r = DATA.ROLES[rk];
                const checked = state.currentRole === rk;
                return `
                  <label class="demo-radio-row ${checked ? "is-checked" : ""}" for="demo-role-${rk}">
                    <input type="radio" name="demoRole" id="demo-role-${rk}" value="${rk}" ${checked ? "checked" : ""} />
                    <span>
                      <span class="demo-radio-title">${esc(r.shortRole)} (${esc(r.name)})</span>
                      <span class="demo-radio-desc">${esc(r.description)}</span>
                    </span>
                  </label>
                `;
              })
              .join("")}
          </div>
          <div id="demo-petugas-field" ${state.currentRole === "petugas" ? "" : "hidden"}>
            <label class="field-label" for="demo-petugas-id">Pilih unit petugas simulasi</label>
            <select class="select" id="demo-petugas-id">
              ${DATA.PETUGAS_DEMO.map(p => `<option value="${esc(p.id)}" ${p.id === getUser().id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
            </select>
          </div>
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:var(--s-2); padding-top:var(--s-3); border-top:1px solid var(--border-hairline);">
            <button type="button" class="btn btn-danger-outline" id="demo-reset-btn">Reset Data Awal</button>
            <div style="display:flex; gap:var(--s-2);">
              <button type="button" class="btn btn-outline" id="demo-cancel-btn">Tutup</button>
              <button type="submit" class="btn btn-primary">Terapkan Peran</button>
            </div>
          </div>
        </form>
      `,
      (root) => {
        root.querySelector("#demo-cancel-btn").addEventListener("click", closeModal);
        root.querySelectorAll('input[name="demoRole"]').forEach((inp) => {
          inp.addEventListener("change", () => {
            root.querySelector("#demo-petugas-field").hidden = inp.value !== "petugas";
            root.querySelectorAll(".demo-radio-row").forEach((row) => {
              row.classList.toggle("is-checked", row.contains(inp));
            });
          });
        });
        root.querySelector("#demo-reset-btn").addEventListener("click", () => {
          state = createInitialState();
          clearDraft();
          saveState();
          closeModal();
          showToast("Data demo dikembalikan ke kondisi awal.");
          renderRoute();
        });
        root.querySelector("#demo-role-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const sel = root.querySelector('input[name="demoRole"]:checked');
          if (!sel) return;
          setActiveRole(sel.value, sel.value === "petugas" ? root.querySelector("#demo-petugas-id").value : undefined);
          ui.akunTab = "default";
          closeModal();
          showToast(`Mode Demo aktif sebagai ${getUser().name}.`);
          renderRoute();
        });
      }
    );
  }

