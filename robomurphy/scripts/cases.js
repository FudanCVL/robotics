// 6-Tool Continuous Motor Interface Console

const MOTOR_TOOLS = [
  {
    name: "arms",
    sig: "arms(left_delta, right_delta, rot_rad, sec)",
    rate: "30 Hz IK",
    code: `> arms(
    left_delta  = [-0.10, +0.09, +0.01],  # ±0.45 m
    right_delta = [-0.36, +0.21, -0.21],  # world frame
    rot_rad     = [0.0, 0.0, 1.57],       # ±1.57 rad SLERP
    sec         = 1.55                    # 0.2–4.0 s
  )`,
    note: "Relative end-effector motion via Lula IK; returns control_error on reach limits.",
  },
  {
    name: "grippers",
    sig: "grippers(left_m, right_m, sec)",
    rate: "45 N · μ = 1.4",
    code: `> grippers(
    left_m  = 0.00,   # 0.00–0.08 m
    right_m = 0.075,
    sec     = 0.45    # 0.15–2.5 s
  )`,
    note: "Continuous parallel jaws; 6.5–8.5 kg loads stall vertical lift but slide horizontally.",
  },
  {
    name: "joints",
    sig: "joints(arm, delta_rad, sec)",
    rate: "14-DoF Direct",
    code: `> joints(
    arm       = "right",
    delta_rad = [0, 0, 0, 0, 0, 0, +1.57],  # ±1.57 rad/joint
    sec       = 0.90
  )`,
    note: "Direct joint deltas for multi-turn wrist rotations (e.g. ≥360° jar lids, 90° locks).",
  },
  {
    name: "observe",
    sig: "observe()",
    rate: "16 spp RTX",
    code: `> observe()
  -> 960×860 3-view image (main_front + L/R wrist)
  -> 14-DoF q, qdot, eef_pos_m, gripper widths`,
    note: "Fresh path-traced composite and proprioception—zero object poses or trap hints.",
  },
  {
    name: "wait",
    sig: "wait(sec)",
    rate: "240 Hz PhysX",
    code: `> wait(sec = 2.0)  # 0.2–5.5 s`,
    note: "Holds targets while advancing physics to observe tipping, rolling, or rebound.",
  },
  {
    name: "finish",
    sig: "finish()",
    rate: "2.0 s Settle",
    code: `> finish()
  -> 2.0 s steady settle window -> final SR & MPS`,
    note: "Holds robot still for 2.0 s before isolated hands-off and stability scoring.",
  },
];

export function initMotorTools() {
  const tabsEl = document.getElementById("tool-tabs");
  const sigEl = document.getElementById("tool-sig");
  const rateEl = document.getElementById("tool-rate");
  const codeEl = document.getElementById("tool-code");
  const noteEl = document.getElementById("tool-note");

  let active = 0;

  function render() {
    tabsEl.innerHTML = MOTOR_TOOLS.map(
      (t, i) => `<button type="button" class="tool-tab ${i === active ? "is-active" : ""}" data-idx="${i}" role="tab" aria-selected="${i === active}">${t.name}</button>`
    ).join("");
    const t = MOTOR_TOOLS[active];
    sigEl.textContent = t.sig;
    rateEl.textContent = t.rate;
    codeEl.textContent = t.code;
    noteEl.textContent = t.note;
  }

  tabsEl.addEventListener("click", (e) => {
    const b = e.target.closest(".tool-tab");
    if (!b) return;
    active = Number(b.dataset.idx);
    render();
  });

  render();
}
