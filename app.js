(() => {
  "use strict";

  const SIZE = 8;
  const CENTER = Math.floor(SIZE / 2);
  const OMAKASE_TARGET = 30;
  const CHARGE_USES = 2;
  const TOOL_CHARGE = { hammer: 4, shuffle: 5, bomb: 6 };
  const TYPES = ["blue", "green", "orange", "purple", "red", "yellow"];
  const STAGE_LAYOUTS = [
    { name: "", cut: () => false, posts: [], gari: [] },
    { name: "角落ち", cut: (r, c) => Math.min(r, SIZE - 1 - r) + Math.min(c, SIZE - 1 - c) < 2, posts: [], gari: [] },
    { name: "ガリを片づける", cut: () => false, posts: [[4, 4]], gari: [[3, 3, 1], [3, 5, 1], [5, 3, 1], [5, 5, 1]] },
    { name: "仕切り付き", cut: (r, c) => Math.abs(r - (SIZE - 1) / 2) + Math.abs(c - (SIZE - 1) / 2) > 5, posts: [[2, 4], [3, 4], [4, 4]], gari: [] },
    { name: "段違い", cut: (r, c) => (r < 3 && c < 2) || (r > 5 && c > 6), posts: [[2, 5], [6, 3]], gari: [[3, 5, 2], [5, 3, 2], [4, 4, 1]] },
  ];
  const ASSET_REVISION = "sushi-20261111-2";
  const asset = (path) => `${path}?v=${ASSET_REVISION}`;
  const sushiArt = name => `assets/sushi-anime/${name}.png`;
  const img = {
    blue: sushiArt("maguro"), green: sushiArt("tamago"), orange: sushiArt("ebi"),
    purple: sushiArt("ikura"), red: sushiArt("kappa"), yellow: sushiArt("tai")
  };
  const sushiSpecial = { blue: "maguro", green: "tamago", orange: "shrimp", purple: "ikura", red: "kappa", yellow: "row" };
  const sushiName = { blue: "まぐろ", green: "たまご", orange: "えび", purple: "いくら", red: "かっぱ巻き", yellow: "鯛" };
  const typeLetter = { blue: "b", green: "g", orange: "o", purple: "p", red: "r", yellow: "y" };
  const clearEffectAssets = {
    blue: { ring: "assets/effects/circle_B.png", particle: "assets/effects/b_particle.png" },
    green: { ring: "assets/effects/circle_G.png", particle: "assets/effects/g_particle.png" },
    orange: { ring: "assets/effects/circle_O.png", particle: "assets/effects/o_particle.png" },
    purple: { ring: "assets/effects/circle_P.png", particle: "assets/effects/p_particle.png" },
    red: { ring: "assets/effects/circle_R.png", particle: "assets/effects/r_particle.png" },
    yellow: { ring: "assets/effects/circle_Y.png", particle: "assets/effects/y_particle.png" },
  };
  const scoreUnit = {
    match3: 6, chip: 6, makeSpecial: 14, crushSpecial: 12, makeBomb: 20, makeRocket: 12, makeRainbow: 20,
    crushBomb: 12, crushRocket: 20, mixBombBomb: 40, mixBombRocket: 32,
    mixRockets: 24, mixRainbowSpecial: 60, mixRainbowRainbow: 80,
  };
  // 実マップ値は元アプリがサーバーから取得する方式で、添付プロジェクト内にはない。
  // 各ブースターを1回ずつ使える前提で、終盤ほど主役ネタの必要数を上げる。
  const levels = Array.from({ length: 600 }, (_, index) => {
    const phase = index < 100 ? { start: 0, length: 100, types: 2, from: [10, 10], to: [11, 11], moves: 15 }
      : index < 250 ? { start: 100, length: 150, types: 3, from: [10, 8, 8], to: [11, 9, 9], moves: 14 }
      : index < 400 ? { start: 250, length: 150, types: 4, from: [9, 7, 6, 5], to: [10, 8, 6, 6], moves: 13 }
      : index < 500 ? { start: 400, length: 100, types: 5, from: [10, 7, 6, 5, 5], to: [11, 8, 6, 6, 5], moves: 13 }
      : { start: 500, length: 100, types: 6, from: [10, 8, 6, 5, 5, 5], to: [11, 9, 6, 6, 5, 5], moves: 12 };
    const phaseProgress = (index - phase.start) / Math.max(1, phase.length - 1);
    const menu = ["blue", "green", "orange", "purple", "red", "yellow"];
    const targetTypes = Array.from({ length: Math.max(4, phase.types) }, (_, offset) => menu[(index + offset) % menu.length]);
    const goals = Object.fromEntries(targetTypes.map((type, offset) => [type, Math.round((phase.from[offset] ?? 7) + ((phase.to[offset] ?? 8) - (phase.from[offset] ?? 7)) * phaseProgress)]));
    const targetTotal = Object.values(goals).reduce((total, value) => total + value, 0);
    return {
      moves: phase.moves,
      goals,
      starPoints: [
        Math.round(targetTotal * 4.5),
        Math.round(targetTotal * 10.5),
        Math.round(targetTotal * 19),
      ],
    };
  });
  const LEVELS_PER_PAGE = 30;
  const SAVE_KEY = "kappa-match-progress-v1";
  function readProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
      const stars = {};
      for (const [key, value] of Object.entries(raw.stars || {})) {
        if (/^(normal|rush):\d+$/.test(key) && Number.isInteger(value) && value >= 1 && value <= 3) stars[key] = value;
      }
      return {stars, mode:raw.mode === "rush" ? "rush" : "normal", level:Number.isInteger(raw.level) ? Math.max(0,Math.min(levels.length-1,raw.level)) : 0};
    } catch { return {stars:{}, mode:"normal", level:0}; }
  }
  const progress = readProgress();
  function saveProgress() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); return true; }
    catch { return false; }
  }
  function rememberClear(stars) {
    const key = state.mode + ":" + state.level;
    progress.stars[key] = Math.max(progress.stars[key] || 0, stars);
    progress.level = Math.min(levels.length - 1, state.level + 1);
    progress.mode = state.mode;
    return saveProgress();
  }
  function seatCount() { return state.mode === "rush" ? 5 : 3; }
  function modeDescription() { return state.mode === "rush" ? "繁忙チャレンジ · 5席 / 時間切れで退店" : "通常 · 3席 / 手数制"; }
  function setMode(mode) {
    state.mode = mode === "rush" ? "rush" : "normal";
    progress.mode = state.mode; saveProgress();
    $("gameShell").dataset.mode = state.mode;
    $("customerOrder").style.setProperty("--seats", seatCount());
    $("customerOrder").setAttribute("aria-label", seatCount() + "人のお客さまの注文");
    $("modeDescription").textContent = modeDescription();
    for (const button of document.querySelectorAll("[data-mode-choice]")) button.setAttribute("aria-pressed", String(button.dataset.modeChoice === state.mode));
  }
  const soundPaths = {
    move: "SR_ingame_sfx_block_move",
    miss: "SR_ingame_sfx_block_missmatch", click: "SR_ingame_sfx_click", shuffle: "SR_ingame_sfx_shuffle",
    fusion: "SR_ingame_sfx_fusion", rocket1: "SR_ingame_sfx_14_1", rocket2: "SR_ingame_sfx_14_2",
    simpleBomb: "SR_ingame_sfx_33", rainbowHit: "SR_ingame_sfx_15_boom", rainbowThrow: "SR_ingame_sfx_15_firework",
    rainbowStart: "SR_ingame_sfx_15_start", rainbowLoop: "SR_ingame_sfx_15_loop", rainbowEnd: "SR_ingame_sfx_15_end",
    candyStart: "SR_ingame_sfx_22_start", candyLoop: "SR_ingame_sfx_22_loop", candyEnd: "SR_ingame_sfx_22_end",
    bombBomb: "SR_ingame_sfx_3333", bombRocket: "SR_ingame_sfx_4133", rockets: "SR_ingame_sfx_4141",
    rainbowRainbow: "SR_ingame_sfx_5151", hammerSelect: "SR_ingame_item_mh", hammerUse: "SR_ingame_item_hammer",
    packSelect: "SR_ingame_item_cb", packUse: "SR_ingame_item_cb_used", bonusStart: "SR_ingame_sfx_SF",
    bonusLoop: "SR_ingame_bgm_SF_loop", bonusEnd: "SR_ingame_bgm_SF_end", star1: "SR_ingame_sfx_Star_1",
    star2: "SR_ingame_sfx_Star_2", star3: "SR_ingame_sfx_Star_3", countLoop: "SR_ingame_sfx_count_loop",
    countEnd: "SR_ingame_sfx_count_end", gameOver: "SR_ingame_bgm_gameover", stageOpen: "SR_ingame_sfx_slide_in",
    missionFly: "SR_ingame_obj_mission_fly", missionGet: "SR_ingame_obj_mission_get", fiveMove: "SR_ingame_sfx_5move",
  };
  const state = {
    board: [], selected: null, selectionTimer: null, hintTimer: null, busy: false, started: false, muted: true,
    layout: STAGE_LAYOUTS[0], posts: new Set(), gari: new Map(), customers: [], strongMatch: false,
    mode: progress.mode, paused: false, pauseStartedAt: null, collected: {},
    level: progress.level, levelPage: 0, moves: 15, score: 0, combo: 0, bonus: false, finishing: false, goals: { blue: 10, green: 10 },
    servedGuests: 0, customersCreated: 0, guestTarget: 8, failureReason: "",
    omakaseCount: 0, chargeUses: CHARGE_USES, omakaseGainEnabled: false,
    booster: { hammer: 0, shuffle: 0, bomb: 0 }, pointer: null, loops: new Map(),
  };
  const $ = (id) => document.getElementById(id);
  const boardEl = $("board"), burstLayer = $("burstLayer"), scoreLayer = $("scoreLayer"), hint = $("hint"), missionLayer = $("missionLayer");
  boardEl.style.setProperty("--board-size", SIZE);
  let orderDeadline = 0;
  let orderClock;
  let orderPausedAt = null;
  let deliveryTasks = [];
  // A reservation can be waiting to depart. Only launched plates belong on the HUD.
  const onBelt = new Map();
  let reservedSushi = {};
  let preview = null, cheerTimer, stageRun = 0;
  let nextPlateAt = 0;
  let deliveredPlates = 0;
  const KAPPA_CUSTOMERS = ["カーくん", "パー子ちゃん"];
  const ARRIVAL_POSES = [0, 1, 6, 4]; // Front, wave, reach, glance.
  const VOLUME_KEY = "kappa-match-volume-v1";
  const levelsByChannel = { master:100, music:50, effects:65, voice:88 };
  try {
    const saved = JSON.parse(localStorage.getItem(VOLUME_KEY));
    for (const channel of Object.keys(levelsByChannel)) {
      const value = saved?.[channel];
      if (Number.isInteger(value) && value >= 0 && value <= 100) levelsByChannel[channel] = value;
    }
  } catch { /* Private browsing may disable storage. */ }
  const gainFor = channel => state.muted ? 0 : levelsByChannel.master * levelsByChannel[channel] / 10000;
  const activeEffects = new Map(), mediaGains = new WeakMap();
  let matchAudio, matchOutput, volumePausedGame = false;
  // Some mobile browsers ignore media.volume. Use a Web Audio gain for those players.
  function setLevel(player, value) {
    const level = Math.max(0, Math.min(1, value));
    let gain = mediaGains.get(player);
    if (!gain) {
      player.volume = level;
      if (Math.abs(player.volume - level) < .001 || !matchAudio?.createMediaElementSource) return;
      try {
        gain = matchAudio.createGain();
        matchAudio.createMediaElementSource(player).connect(gain).connect(matchAudio.destination);
        mediaGains.set(player, gain);
        player.volume = 1;
      } catch { return; }
    }
    gain.gain.value = level;
  }
  let bgm = $("bgm"), bgmNext = null, bgmFadeFrame = 0, bgmTransitioning = false;
  let fadeShare = 0;
  const sounds = Object.fromEntries(Object.entries(soundPaths).map(([name, file]) => {
    const audio = new Audio(`assets/AudioClip/${file}.ogg`); audio.preload = "auto"; audio.load(); return [name, audio];
  }));
  bgm.loop = false; bgm.load();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const voices = Object.fromEntries(["chain", "festival", "thanks"].map(name => {
    const audio = new Audio(`assets/voices/${name}.mp3?v=1`);
    audio.preload = "auto";
    return [name, audio];
  }));
  let activeVoice = null, pendingVoice = null, voiceWatchdog = null, activeVoicePriority = 0;
  function updateMusicLevels() {
    const level = gainFor("music") * (activeVoice ? .32 : 1);
    setLevel(bgm, level * (1 - fadeShare));
    if (bgmNext) setLevel(bgmNext, level * fadeShare);
  }
  function applyVolumes() {
    if (activeVoice && !gainFor("voice")) stopVoice();
    if (activeVoice) setLevel(activeVoice, gainFor("voice"));
    updateMusicLevels();
    for (const [player, base] of activeEffects) setLevel(player, base * gainFor("effects"));
    if (!gainFor("effects")) stopCues();
    if (matchOutput) matchOutput.gain.value = gainFor("effects") / .65;
  }
  function stopVoice() {
    clearTimeout(voiceWatchdog);
    pendingVoice = null;
    activeVoicePriority = 0;
    if (activeVoice) { activeVoice.pause(); activeVoice.currentTime = 0; activeVoice = null; }
    updateMusicLevels();
  }
  function speak(name, priority = 1) {
    if (!gainFor("voice") || state.paused || document.hidden || !voices[name]) return;
    // Keep one current phrase and only the newest stronger cheer, never a long queue.
    if (activeVoice) {
      if (priority <= activeVoicePriority) return;
      if (!pendingVoice || priority >= pendingVoice.priority) pendingVoice = { name, priority, at: performance.now() };
      return;
    }
    const player = voices[name].cloneNode(true);
    activeVoice = player;
    activeVoicePriority = priority;
    setLevel(player, gainFor("voice"));
    updateMusicLevels();
    const finish = () => {
      if (activeVoice !== player) return;
      const next = pendingVoice;
      stopVoice();
      if (next && performance.now() - next.at < 2400) speak(next.name, next.priority);
    };
    player.addEventListener("ended", finish, { once: true });
    player.addEventListener("error", finish, { once: true });
    voiceWatchdog = setTimeout(() => { player.pause(); finish(); }, 4500);
    player.play().catch(finish);
  }

  const fxMap = {
    fusion:"forge", simpleBomb:"burst", packUse:"burst", hammerUse:"slice", shuffle:"spin",
    rocket1:"slice", rocket2:"slice", rainbowThrow:"salad", rainbowStart:"salad",
    rainbowEnd:"impact", rainbowRainbow:"impact", missionGet:"served",
    star1:"star1", star2:"star2", star3:"star3"
  };
  const playingCues = new Set(), recentCues = new Map();
  let fxBuffer;
  function enableMatchAudio() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!matchAudio) {
      matchAudio = new Context();
      matchOutput = matchAudio.createGain();
      matchOutput.gain.value = gainFor("effects") / .65;
      if (matchAudio.createDynamicsCompressor) {
        const limiter = matchAudio.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.knee.value = 6;
        limiter.ratio.value = 10;
        limiter.attack.value = .002;
        limiter.release.value = .095;
        // Catch peaks faster than the compressor attack, leaving room for the music.
        const ceiling = matchAudio.createWaveShaper();
        ceiling.curve = Float32Array.from({length:4097}, (_,i) => {
          const x = i/2048 - 1, a = Math.abs(x);
          return a <= .52 ? x : Math.sign(x) * (.52 + .26*Math.tanh((a-.52)/.26));
        });
        matchOutput.connect(limiter).connect(ceiling).connect(matchAudio.destination);
      } else matchOutput.connect(matchAudio.destination);
      // Decode the shared mono sample bank once, on the user's first sound gesture.
      const bank = window.KappaFxBank;
      if (bank && matchAudio.createBuffer) {
        const bytes = window.atob(bank.pcm);
        fxBuffer = matchAudio.createBuffer(1, bytes.length / 2, bank.rate);
        const data = fxBuffer.getChannelData(0);
        for (let i=0; i<data.length; i++) {
          const n = bytes.charCodeAt(2*i) | (bytes.charCodeAt(2*i+1)<<8);
          data[i] = (n<<16>>16) / 32768;
        }
      }
    }
    matchAudio.resume().catch(() => {});
  }
  function stopCues() {
    for (const src of playingCues) { src.stop(); src.disconnect(); }
    playingCues.clear();
    recentCues.clear();
  }
  function cue(name, {level=1, delay=0, rate=1, pan=0, audition=false}={}) {
    if (!fxBuffer || !gainFor("effects") || document.hidden || (state.paused && !audition)) return;
    const bank = window.KappaFxBank;
    const [offset, length] = bank.cues[name];
    const time = matchAudio.currentTime + delay;
    // A board-wide special can trigger dozens of identical hits in one frame.
    if (!audition && !delay) {
      if (time - (recentCues.get(name) ?? -1) < .076) return;
      recentCues.set(name,time);
    }
    if (playingCues.size >= 22) return;
    const src = matchAudio.createBufferSource(), gain = matchAudio.createGain();
    src.buffer = fxBuffer;
    src.playbackRate.value = rate;
    gain.gain.value = .65 * level * (activeVoice && !audition ? .75 : 1);
    src.connect(gain);
    if ((pan || name === "ride") && matchAudio.createStereoPanner) {
      const stereo = matchAudio.createStereoPanner();
      stereo.pan.setValueAtTime(pan,time);
      if (name === "ride") stereo.pan.linearRampToValueAtTime(.57,time + length/bank.rate);
      gain.connect(stereo).connect(matchOutput);
    } else gain.connect(matchOutput);
    playingCues.add(src);
    src.onended = () => { playingCues.delete(src); src.disconnect(); gain.disconnect(); };
    src.start(time,offset/bank.rate);
    src.stop(time+length/bank.rate/rate);
  }
  function playMatchSound(combo, delay=0, audition=false) {
    if (!fxBuffer) { if (!audition) play("missionGet",.68); return; }
    cue("match"+Math.min(8,Math.max(1,combo)),{delay,audition});
  }
  function playAudition(kind) {
    if (!gainFor("effects") || !volumeDialog.open) return;
    enableMatchAudio();
    stopCues();
    const demo = (name,delay,level=1) => cue(name,{delay,level,audition:true});
    if (kind === "chain") {
      for (let n=1; n<=6; n++) playMatchSound(n,(n-1)*.31,true);
      demo("roll",1.93,.8);
    } else if (kind === "train") {
      demo("bell",0);
      trainSounds([185,340,502,643,805,952,1120],1.25,true,false);
      demo("arrival",3.11);
    } else {
      demo("clear",0);
      for (let n=1; n<=3; n++) demo("star"+n,.82+n*.16,.82);
    }
  }

  function play(name, volume = .82, loop = false) {
    if (!gainFor("effects") || state.paused || document.hidden || !sounds[name]) return null;
    if (!loop && fxBuffer && fxMap[name]) {
      cue(fxMap[name],{level:volume,delay:name==="missionGet" ? .09 : 0});
      return null;
    }
    const player = sounds[name].cloneNode(true);
    player.loop = loop; player.preload = "auto";
    activeEffects.set(player, volume * .8);
    if (loop) state.loops.set(name, player);
    setLevel(player, volume * .8 * gainFor("effects"));
    const release = () => {
      activeEffects.delete(player);
      if (state.loops.get(name) === player) state.loops.delete(name);
      player.remove();
    };
    player.addEventListener("ended", release, { once:true });
    player.addEventListener("error", release, { once:true });
    player.play().catch(release);
    return player;
  }
  function playLoop(name, volume = .45) {
    return state.loops.has(name) ? null : play(name, volume, true);
  }
  function stopLoop(name) { const player = state.loops.get(name); if (!player) return; player.pause(); player.currentTime = 0; player.remove(); activeEffects.delete(player); state.loops.delete(name); }
  function stopAllLoops() { [...state.loops.keys()].forEach(stopLoop); }
  function stopEffects() {
    stopCues();
    stopAllLoops();
    for (const player of activeEffects.keys()) { player.pause(); player.remove(); }
    activeEffects.clear();
  }
  function clearBgmLoop() {
    cancelAnimationFrame(bgmFadeFrame); bgmFadeFrame = 0; bgmTransitioning = false; fadeShare = 0;
    if (bgmNext) { bgmNext.pause(); bgmNext.currentTime = 0; bgmNext = null; }
  }
  function prepareBgmLoop() {
    clearBgmLoop();
    const current = bgm, next = new Audio(current.currentSrc || current.src), crossfadeMs = 1400;
    next.preload = "auto"; next.loop = false; bgmNext = next; updateMusicLevels(); next.load();
    current.ontimeupdate = () => {
      if (bgm !== current || bgmTransitioning || state.muted || state.finishing || !Number.isFinite(current.duration) || current.currentTime < current.duration - crossfadeMs / 1000) return;
      bgmTransitioning = true;
      next.play().then(() => {
        const startedAt = performance.now();
        const fade = (now) => {
          if (bgm !== current || bgmNext !== next || state.muted || state.finishing) return;
          fadeShare = Math.max(0, Math.min(1, (now - startedAt) / crossfadeMs));
          updateMusicLevels();
          if (fadeShare < 1) { bgmFadeFrame = requestAnimationFrame(fade); return; }
          current.pause(); current.currentTime = 0; current.ontimeupdate = null; current.onended = null;
          bgm = next; bgmNext = null; bgmFadeFrame = 0; bgmTransitioning = false; prepareBgmLoop();
        };
        bgmFadeFrame = requestAnimationFrame(fade);
      }).catch(() => { bgmTransitioning = false; });
    };
    current.onended = () => {
      if (bgm !== current || state.muted || state.finishing || bgmTransitioning || document.hidden) return;
      current.currentTime = 0; updateMusicLevels(); current.play().catch(() => {});
    };
  }
  function stopBgm() { clearBgmLoop(); bgm.pause(); bgm.currentTime = 0; }
  function beginGameBgm() {
    if (state.muted || state.paused || document.hidden) return;
    stopBgm(); prepareBgmLoop(); bgm.play().catch(() => setHint("左上のスピーカーから音量を設定できます", true));
  }
  function resumeBgm() { if (state.started && (!state.paused || volumePausedGame) && !document.hidden && !state.muted && !state.finishing && bgm.paused) { prepareBgmLoop(); bgm.play().catch(() => {}); } }
  function specialImage(piece) {
    return img[piece.type];
  }
  function choose() { return TYPES[Math.floor(Math.random() * TYPES.length)]; }
  function tile(type = choose(), special = null) { return { type, special, id: Math.random().toString(36).slice(2) }; }
  function key(r, c) { return `${r}:${c}`; }
  function coords(entry) { return entry.split(":").map(Number); }
  function addCell(set, r, c) { if (r >= 0 && c >= 0 && r < SIZE && c < SIZE) set.add(key(r, c)); }
  function inBoard(r, c) { return r >= 0 && c >= 0 && r < SIZE && c < SIZE; }
  function config() { return levels[state.level]; }
  function renderLevelSelect() {
    const first = state.levelPage * LEVELS_PER_PAGE, last = Math.min(first + LEVELS_PER_PAGE, levels.length);
    $("levelPageLabel").textContent = `${first + 1} - ${last} / ${levels.length}`;
    $("levelPrev").disabled = first === 0; $("levelNext").disabled = last === levels.length;
    $("levelGrid").replaceChildren(...levels.slice(first, last).map((_, index) => {
      const level = first + index, button = document.createElement("button");
      button.type = "button"; button.className = `level-choice${level === state.level ? " current" : ""}`;
      button.dataset.level = level; button.textContent = level + 1;
      const earned = progress.stars[state.mode + ":" + level];
      if (earned) { const badge = document.createElement("small"); badge.className="saved-stars"; badge.textContent="★".repeat(earned); button.append(badge); } button.setAttribute("aria-label", `ステージ ${level + 1}`);
      if (level === state.level) button.setAttribute("aria-current", "true");
      return button;
    }));
  }
  function openLevelSelect() {
    state.levelPage = Math.floor(state.level / LEVELS_PER_PAGE); $("intro").classList.add("hidden");
    $("levelSelect").classList.remove("hidden"); renderLevelSelect();
  }
  function startSelectedLevel(level) {
    state.level = level; state.started = true; $("levelSelect").classList.add("hidden");
    progress.level = level; saveProgress();
    resetStage(); play("click"); openCurtain(); beginGameBgm();
  }

  function openCurtain() {
    const curtain = $("openingCurtain"); curtain.classList.remove("play"); void curtain.offsetWidth; curtain.classList.add("play");
    play("stageOpen", .58); setTimeout(() => curtain.classList.remove("play"), 700);
  }

  function resetStage() {
    expressActive = false; $("departure").hidden = true; $("game").classList.remove("express-trip");
    stopCues();
    stageRun++;
    onBelt.clear();
    const selection = window.getSelection?.();
    if (selection?.anchorNode && $("gameShell").contains(selection.anchorNode)) selection.removeAllRanges();
    hideCheer();
    closePreview();
    state.pointer = null;
    burstLayer.replaceChildren(); scoreLayer.replaceChildren(); missionLayer.replaceChildren();
    boardEl.classList.remove("shuffling");
    $("moveBadge").classList.remove("five-warning");
    state.paused = false; state.pauseStartedAt = null; state.collected = {};
    $("pausePanel").classList.add("hidden");
    setMode(state.mode);
    stopVoice();
    orderPausedAt = null;
    deliveryTasks = []; reservedSushi = {}; nextPlateAt = 0; deliveredPlates = 0;
    $("laneTrack").querySelectorAll(".serving-plate").forEach((plate) => plate.remove());
    $("serviceLane").classList.remove("running", "express");
    $("laneTitle").textContent = "回転すしレーン";
    $("laneStatus").textContent = "そろえた寿司をお届け";
    const next = config();
    state.moves = next.moves + 1; state.chargeUses = CHARGE_USES; state.score = 0; state.combo = 0; state.bonus = false; state.finishing = false;
    resetOmakaseGauge();
    state.goals = { ...next.goals }; state.booster = { hammer: 0, shuffle: 0, bomb: 0 }; state.busy = false; clearSelection(); clearMoveHint();
    state.layout = STAGE_LAYOUTS[state.level % STAGE_LAYOUTS.length];
    state.posts = new Set(state.layout.posts.map(([r, c]) => key(r, c)));
    state.gari = new Map(state.layout.gari.map(([r, c, strength]) => [key(r, c), strength]));
    createCustomers();
    fillStartingBoard();
    clearInterval(orderClock);
    if (state.started && state.mode === "rush") {
      startOrderClock(700);
      orderClock = setInterval(() => { checkOrderTimeout(); updateOrderClock(); }, 150);
    } else {
      orderDeadline = 0;
    }
    defaultHint();
    updateHud(); render(); scheduleMoveHint();
  }
  function startOrderClock(delay = 0) {
    if (state.mode !== "rush") { orderDeadline = 0; state.customers.forEach(g => g.deadline = 0); return; }
    const now = performance.now();
    state.customers.forEach((guest, index) => { guest.deadline = now + delay + customerPatience() * 1000 + index * 4500; });
    orderDeadline = now + delay + customerPatience() * 1000;
  }
  function customerComplete(guest) { return Object.values(guest.orders).every(amount => amount <= 0); }
  function customerPatience() { return Math.max(25, 32 - Math.floor(state.level / 100)); }
  function customerOrders(arrival) {
    const menu = Object.keys(config().goals);
    const first = menu[(arrival + state.level) % menu.length];
    const second = menu[(arrival + state.level + 1 + Math.floor(arrival / menu.length)) % menu.length];
    const other = second === first ? menu[(menu.indexOf(first) + 1) % menu.length] : second;
    return {[first]:2,[other]:state.level >= 50 && arrival % 2 === 0 ? 2 : 1};
  }
  function makeCustomer(seat, arrival) {
    const guest = { seat, portrait:(state.level + arrival) % (KAPPA_CUSTOMERS.length * ARRIVAL_POSES.length),
      orders:customerOrders(arrival),
      reserved:{}, eaten:0, deadline:0, angryUntil:0, eatingUntil:0, counted:false, leaving:false, left:false };
    for (const [type, amount] of Object.entries(guest.orders)) state.goals[type]=(state.goals[type] || 0)+amount;
    return guest;
  }
  function createCustomers() {
    state.servedGuests = 0; state.customersCreated = seatCount();
    state.guestTarget = state.mode === "rush" ? Math.min(12, 8 + Math.floor(state.level / 100)) : Math.min(8, 3 + Math.floor(state.level / 5));
    state.failureReason = ""; state.goals = {};
    state.customers = Array.from({length:seatCount()}, (_,seat) => makeCustomer(seat,seat));
    renderCustomerCards();
  }
  function renderCustomerCards() {
    const cards = state.customers.map(guest => {
      const card = document.createElement("article"); card.className = "guest-seat"; card.dataset.seat = guest.seat;
      card.setAttribute("aria-label", `${guest.seat + 1}番席のお客さま`);
      const heading = document.createElement("div"); heading.className = "guest-heading";
      const seat = document.createElement("b"), clock = document.createElement("span");
      seat.textContent = `${guest.seat + 1}番席`; clock.className = "guest-clock"; heading.append(seat, clock);
      const patience = document.createElement("div"); patience.className = "guest-patience"; patience.setAttribute("aria-hidden", "true"); patience.append(document.createElement("i"));
      const portrait = document.createElement("div"); portrait.className = "guest-face";
      const character = guest.portrait % KAPPA_CUSTOMERS.length;
      const group = Math.floor((guest.portrait - guest.seat) / KAPPA_CUSTOMERS.length);
      const pose = ARRIVAL_POSES[(group + guest.seat + ARRIVAL_POSES.length) % ARRIVAL_POSES.length];
      const image = document.createElement("div"); image.className = "guest-avatar"; image.setAttribute("role", "img"); image.setAttribute("aria-label", KAPPA_CUSTOMERS[character]);
      image.style.setProperty("--avatar-x", character ? "100%" : "0%");
      image.style.setProperty("--arrival-pose", pose);
      image.classList.toggle("full-body", pose === 6);
      portrait.append(image);
      const speech = document.createElement("b"); speech.className = "guest-speech";
      const orders = document.createElement("ul"); orders.className = "guest-orders";
      for (const type of Object.keys(guest.orders)) {
        const item = document.createElement("li"); item.dataset.type = type;
        const sushi = document.createElement("img"), count = document.createElement("strong");
        sushi.src = img[type]; sushi.alt = sushiName[type]; item.append(sushi, count); orders.append(item);
      }
      const stack = document.createElement("div"); stack.className = "guest-stack";
      card.append(heading, patience, speech, portrait, orders, stack); return card;
    });
    $("customerOrder").replaceChildren(...cards);
  }
  function updateCustomerCards() {
    const now = Math.min(orderPausedAt ?? Infinity, state.pauseStartedAt ?? Infinity, performance.now());
    for (const guest of state.customers) {
      const card = $("customerOrder").querySelector(`[data-seat="${guest.seat}"]`);
      if (!card) continue;
      const done = customerComplete(guest), eating = performance.now() < guest.eatingUntil;
      const incoming = [...onBelt.values()].filter(plate => plate.guest === guest);
      const serving = incoming.length > 0;
      card.classList.toggle("receiving", serving);
      card.classList.toggle("satisfied", done && !eating);
      const seconds = Math.max(0, Math.ceil((guest.deadline - now) / 1000));
      card.style.setProperty("--patience", done ? 1 : guest.deadline ? Math.min(1, seconds / (customerPatience() + guest.seat * 4.5)) : 1);
      card.dataset.mood = guest.left ? "left" : guest.leaving ? "leaving" : eating ? "eating" : done ? "happy" : performance.now() < guest.angryUntil ? "angry" : guest.deadline && seconds <= 5 ? "urgent" : "waiting";
      card.querySelector(".guest-clock").textContent = guest.left ? "退店" : guest.leaving ? "0秒" : done ? "満足！" : serving && !guest.deadline ? "配膳中" : guest.deadline ? `${seconds}秒` : "";
      card.querySelector(".guest-speech").textContent = guest.left ? "帰っちゃった…" : guest.leaving ? "もう帰る！" : eating ? "もぐもぐ♪" : done ? "ありがとう！" : card.dataset.mood === "angry" ? "遅いよ〜！" : card.dataset.mood === "urgent" ? "まだかな？" : serving ? "配膳中" : "これください";
      for (const [type, amount] of Object.entries(guest.orders)) {
        const item = card.querySelector(`[data-type="${type}"]`);
        item.classList.toggle("served", amount === 0);
        item.title = `${sushiName[type]} ${amount ? `あと${amount}皿` : "提供済み"}`;
        const delivering = incoming.filter(plate => plate.type === type).length;
        item.querySelector("strong").textContent = amount ? `${amount}皿` : "✓";
        item.classList.toggle("delivering", delivering > 0);
        item.setAttribute("aria-label", `${sushiName[type]} あと${amount}皿${delivering ? `・${delivering}皿配膳中` : ""}`);
      }
      const stack = card.querySelector(".guest-stack");
      if (stack.dataset.count !== String(guest.eaten)) {
        stack.dataset.count = guest.eaten; stack.replaceChildren();
        for (let i = 0; i < guest.eaten; i++) { const plate = document.createElement("i"); plate.style.bottom = `${i * 3}px`; stack.append(plate); }
        stack.setAttribute("aria-label", `${guest.eaten}皿完食`);
      }
    }
  }
  function updateOrderClock() {
    updateCustomerCards();
    const completed = state.servedGuests, plates = $("progressPlates");
    const progressText = "お届け " + completed + " / " + state.guestTarget + "人";
    if ($("orderMessage").textContent !== progressText) {
      $("orderMessage").textContent = progressText;
      plates.replaceChildren(...Array.from({length:state.guestTarget},(_,i) => {
        const plate = document.createElement("i");
        if (i < completed) { plate.className = "checked"; plate.textContent = "✓"; }
        return plate;
      }));
    }
    $("orderTime").textContent = orderPausedAt !== null ? "配膳中 · 時計ストップ" : "残り5秒でお客さまがそわそわ";
  }
  function checkOrderTimeout() {
    if (state.mode !== "rush" || state.paused || document.hidden || !state.started || state.busy || orderPausedAt !== null || state.finishing || goalsComplete()) return;
    const now = performance.now();
    const guest = state.customers.find(g => !customerComplete(g) && g.deadline && now >= g.deadline);
    if (!guest) return;
    guest.leaving = true;
    state.failureReason = `${guest.seat + 1}番席のお客さまが、待ちきれず怒って帰ってしまいました`;
    setHint("お客さまが怒って退店！", true);
    void finish(false, guest);
  }
  function openCell(r, c) {
    return inBoard(r, c) && !state.layout.cut(r, c) && !state.posts.has(key(r, c)) && !state.gari.has(key(r, c));
  }
  function fillStartingBoard() {
    do {
      state.board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
        if (!openCell(r, c)) continue;
        const allowed = TYPES.filter((type) =>
          !(state.board[r][c - 1]?.type === type && state.board[r][c - 2]?.type === type) &&
          !(state.board[r - 1]?.[c]?.type === type && state.board[r - 2]?.[c]?.type === type));
        state.board[r][c] = tile(allowed[Math.floor(Math.random() * allowed.length)]);
      }
    } while (!hasPossibleMove());
  }
  function clearSelection() { clearTimeout(state.selectionTimer); state.selectionTimer = null; state.selected = null; }
  function selectTile(cell) { clearSelection(); state.selected = cell; render(); }
  async function tapTile(cell) {
    if (state.paused || state.busy || preview || !state.started) return;
    hideCheer();
    const previous = state.selected;
    if (previous && neighbors(previous, cell)) { clearSelection(); await attemptMove(previous, cell); }
    else if (previous?.r === cell.r && previous?.c === cell.c) { clearSelection(); render(); defaultHint(); scheduleMoveHint(); }
    else { selectTile(cell); setHint("隣の寿司をタップして入れ替えよう"); }
  }
  const toolNames = { hammer:"包丁", shuffle:"お皿まわし", bomb:"わさび玉", charge:"かっぱ特急" };
  function defaultHint() {
    setHint("");
  }
  function clearMoveHint() {
    clearTimeout(state.hintTimer); state.hintTimer = null;
    document.querySelectorAll(".hinted").forEach(node => node.classList.remove("hinted"));
    if (!preview) defaultHint();
  }
  function scheduleMoveHint() {
    clearTimeout(state.hintTimer);
    const blocked = () => !state.started || state.paused || state.busy || state.finishing || preview || state.pointer || state.selected || orderPausedAt !== null;
    if (blocked()) return;
    state.hintTimer = setTimeout(() => {
      if (blocked()) return;
      const move = chooseBestMove();
      const tool = bestTool();
      if (tool && (!move || tool.value > move.value)) {
        const button = tool.type === "charge" ? $("chargeButton") : document.querySelector('[data-booster="' + tool.type + '"]');
        button?.classList.add("hinted");
        setHint(toolNames[tool.type] + "で注文を進めよう");
      } else if (move) {
        [move.a, move.b].forEach(({r,c}) => boardEl.querySelector('[data-row="' + r + '"][data-col="' + c + '"]')?.classList.add("hinted"));
        setHint("光る寿司を入れ替えよう");
      }
    }, 8000);
  }
  function setHint(text, warning = false) { hint.textContent = text; hint.classList.toggle("warning", warning); }
  function swap(a, b) { const saved = state.board[a.r][a.c]; state.board[a.r][a.c] = state.board[b.r][b.c]; state.board[b.r][b.c] = saved; }
  function neighbors(a, b) { return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1; }
  function isSpecialMix(first, second) { return Boolean(first?.special === "rainbow" || second?.special === "rainbow" || (first?.special && second?.special)); }

  function findMatches() {
    const cells = new Set(), groups = [];
    for (let r = 0; r < SIZE; r++) {
      let start = 0;
      for (let c = 1; c <= SIZE; c++) {
        if (c < SIZE && state.board[r][c]?.type === state.board[r][start]?.type) continue;
        if (state.board[r][start] && c - start >= 3) { const line = []; for (let x = start; x < c; x++) { cells.add(key(r, x)); line.push([r, x]); } groups.push({ cells: line, dir: "row" }); }
        start = c;
      }
    }
    for (let c = 0; c < SIZE; c++) {
      let start = 0;
      for (let r = 1; r <= SIZE; r++) {
        if (r < SIZE && state.board[r][c]?.type === state.board[start][c]?.type) continue;
        if (state.board[start][c] && r - start >= 3) { const line = []; for (let y = start; y < r; y++) { cells.add(key(y, c)); line.push([y, c]); } groups.push({ cells: line, dir: "col" }); }
        start = r;
      }
    }
    return { cells, groups };
  }
  function outstanding(type) {
    return Math.max(0, (state.goals[type] || 0) - (reservedSushi[type] || 0));
  }
  // A plate outranks any amount of partial progress. Carry belongs to the
  // whole order book, so it is applied just once per type.
  function orderValue(cells) {
    const counts = {}, walls = new Set();
    for (const entry of cells) {
      const [r,c] = coords(entry), piece = state.board[r][c];
      if (piece) counts[piece.type] = (counts[piece.type] || 0) + 1;
      for (const [dr,dc] of [[0,0],[0,1],[0,-1],[1,0],[-1,0]]) {
        const wall = key(r+dr,c+dc);
        if (state.gari.has(wall)) walls.add(wall);
      }
    }
    let plates = 0, progress = 0;
    for (const [type,n] of Object.entries(counts)) {
      const needed = outstanding(type), carry = state.collected[type] || 0;
      plates += Math.min(needed, Math.floor((n + carry) / 3));
      progress += Math.min(n, Math.max(0, 3 * needed - carry));
    }
    return plates * 10000 + progress * 100 + walls.size;
  }
  function getMoves(firstOnly = false) {
    const moves = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) for (const [dr,dc] of [[0,1],[1,0]]) {
      const a = {r,c}, b = {r:r+dr,c:c+dc};
      if (!openCell(r,c) || !openCell(b.r,b.c)) continue;
      const first = state.board[r][c], second = state.board[b.r][b.c];
      if (!first || !second) continue;
      swap(a,b);
      try {
        const found = findMatches(), mix = mixPlan(a,b,first,second,true);
        if (!mix && !found.cells.has(key(r,c)) && !found.cells.has(key(b.r,b.c))) continue;
        if (firstOnly) return [{a,b}];
        const made = !mix && createSpecial(found,[b,a]);
        if (made) found.cells.delete(key(made.r,made.c));
        const effect = expandSpecials(mix?.cells || found.cells, mix?.rainbowTargets, mix?.skipped, undefined, true);
        const value = orderValue(effect.cells);
        const priority = value * 1000 + (mix || made ? 100 : 0) + effect.cells.size;
        moves.push({a,b,value,priority});
      } finally { swap(a,b); }
    }
    return moves;
  }
  function chooseBestMove() { return getMoves().sort((a,b) => b.priority - a.priority)[0]; }
  function hasPossibleMove() { return getMoves(true).length > 0; }

  function render() {
    boardEl.innerHTML = "";
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const current = state.board[r][c], entry = key(r, c), gari = state.gari.get(entry), post = state.posts.has(entry);
      if (!current && !gari && !post) continue;
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.style.gridRow = r + 1;
      cell.style.gridColumn = c + 1;
      if (gari || post) {
        cell.classList.add(gari ? "gari-cell" : "fixed-cell");
        cell.dataset.row = r;
        cell.dataset.col = c;
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label", gari ? `ガリの壁 あと${gari}回` : "壊せない木の壁");
        cell.title = gari ? `隣で${gari}回マッチすると崩れるガリの壁` : "動かせない木の仕切り壁";
        if (gari) {
          cell.dataset.layers = gari;
          for (let layer = 0; layer < gari; layer++) {
            const ginger = document.createElement("img");
            ginger.src = "assets/gari-wall.png"; ginger.alt = "";
            ginger.className = "ginger-layer";
            ginger.style.setProperty("--layer", layer);
            cell.append(ginger);
          }
        } else {
          const brace = document.createElement("i"); brace.className = "wall-brace"; cell.append(brace);
        }
        boardEl.append(cell);
        continue;
      }
      const dropped = current.dropped, spawned = current.spawned;
      const button = document.createElement("button");
      button.className = `tile${dropped ? " drop" : ""}${spawned ? " special-spawn" : ""}${current.special ? ` special special-${current.special}` : ""}${state.selected?.r === r && state.selected?.c === c ? " selected" : ""}`;
      button.style.setProperty("--drop-distance", `${Math.min(115, 18 + (current.dropDistance || 1) * 14)}px`);
      button.type = "button"; button.dataset.row = r; button.dataset.col = c; button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", current.special === "rainbow" ? "サラダ軍艦 同じネタを全消し" : `${sushiName[current.type]}${current.special ? " 特上" : ""}`);
      if (current.special === "rainbow") button.title = "隣のネタと入れ替えると、そのネタを一斉消去";
      if (current.special === "rainbow") {
        const sushi = document.createElement("img"); sushi.className = "salad-gunkan";
        sushi.src = sushiArt("salad"); sushi.alt = ""; button.append(sushi);
      } else {
        const image = document.createElement("img"); image.src = specialImage(current); image.alt = ""; button.append(image);
      }
      cell.append(button); boardEl.append(cell);
      delete current.dropped; delete current.spawned; delete current.dropDistance;
    }
  }
  function starCount() { const points = config().starPoints; return Math.max(1, points.filter((point) => state.score >= point).length); }
  function updateHud() {
    $("levelLabel").textContent = state.level + 1; $("moveLabel").textContent = state.moves;
    const remaining = Math.max(0,state.guestTarget - state.servedGuests);
    const current = onBelt.values().next().value;
    const goalArt = current ? img[current.type] : state.gari.size ? "assets/gari-wall.png" :
      img[TYPES.find(t => state.goals[t] > 0)] || sushiArt("platter");
    if ($("goalIcon").dataset.art !== goalArt) {
      $("goalIcon").dataset.art = goalArt; $("goalIcon").src = goalArt;
    }
    if (current) {
      $("gariGoal").textContent = sushiName[current.type];
      $("goalNote").textContent = (current.guest.seat + 1) + "番席へ配膳中";
    } else if (state.gari.size) {
      $("gariGoal").textContent = "ガリ あと" + state.gari.size + "個";
      $("goalNote").textContent = "となりでそろえよう";
    } else {
      $("gariGoal").textContent = remaining ? "あと" + remaining + "人" : "全員満足！";
      $("goalNote").textContent = remaining === 1 ? "でクリア！" : remaining ? "ご注文をお届け" : "お届け完了";
    }
    updateOrderClock();
    renderCollection();
    $("pauseButton").disabled = !state.started || state.finishing;
    updateTools();
    updateOmakaseHud();
    updateSoundButton();
  }
  function updateTools() {
    document.querySelectorAll(".booster").forEach((button) => {
      const type = button.dataset.booster;
      const required = TOOL_CHARGE[type];
      const progress = state.booster[type];
      const ready = progress >= required;
      const meter = button.querySelector("em");
      if (meter.dataset.value !== String(progress)) {
        meter.dataset.value = progress;
        const ticks = document.createElement("i");
        ticks.setAttribute("aria-hidden","true");
        for (let i=0; i<required; i++) {
          const tick = document.createElement("b");
          if (i < progress) tick.className = "filled";
          ticks.append(tick);
        }
        meter.replaceChildren(ticks, ready ? "使える" : progress + "/" + required);
      }
      button.disabled = !ready || state.busy || state.paused || !state.started || !!preview;
      button.classList.toggle("tool-ready", ready);
    });
  }
  function updateOmakaseHud() {
    const button = $("chargeButton");
    const amount = state.omakaseCount;
    const ready = amount >= OMAKASE_TARGET && state.chargeUses > 0;
    $("chargeName").textContent = "かっぱ特急";
    $("chargeCall").textContent = expressActive ? "運行中" : ready ? "出発進行！" : "";
    button.classList.toggle("in-service", expressActive);
    button.style.setProperty("--distance", Math.min(1,amount/OMAKASE_TARGET));
    $("comboLabel").textContent = expressActive || ready || !state.chargeUses ? "" : amount + "/" + OMAKASE_TARGET;
    $("usesLeft").textContent = state.chargeUses ? "あと" + state.chargeUses + "回" : "使用済み";
    if (!ready) button.classList.remove("fully-charged");
    else if (!state.busy && !state.paused) button.classList.add("fully-charged");
    $("omakaseFill").style.width = amount / OMAKASE_TARGET * 100 + "%";
    button.disabled = !ready || state.busy || state.paused || !state.started || !!preview;
  }
  function resetOmakaseGauge() {
    state.omakaseCount = 0; state.omakaseGainEnabled = false;
  }
  function addOmakaseClear() {
    if (!state.omakaseGainEnabled || state.chargeUses === 0 || state.omakaseCount >= OMAKASE_TARGET) return;
    state.omakaseCount = Math.min(OMAKASE_TARGET, state.omakaseCount + 1);
    if (state.omakaseCount === OMAKASE_TARGET) cue("charged",{delay:.14,level:.82});
  }
  function positionAt(r, c) {
    const cell = boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`)?.closest(".cell"); if (!cell) return null;
    const rect = cell.getBoundingClientRect(), container = burstLayer.getBoundingClientRect(); return { x: rect.left - container.left + rect.width / 2, y: rect.top - container.top + rect.height / 2 };
  }
  function burst(r, c, type) {
    const position = positionAt(r, c), assets = clearEffectAssets[type] || clearEffectAssets.yellow; if (!position) return;
    if (burstLayer.querySelectorAll(".clear-effect").length >= 12) burstLayer.querySelector(".clear-effect")?.remove();
    const effect = document.createElement("div");
    effect.className = `clear-effect effect-${type}`;
    effect.style.left = `${position.x}px`;
    effect.style.top = `${position.y}px`;
    const ring = document.createElement("img"); ring.className = "clear-ring"; ring.src = assets.ring; ring.alt = ""; effect.append(ring);
    const glint = document.createElement("img"); glint.className = "clear-glint"; glint.src = "assets/effects/ef01.png"; glint.alt = ""; effect.append(glint);
    for (let i = 0; i < 3; i++) {
      const shard = document.createElement("img"), angle = Math.PI * 2 * i / 3 + (Math.random() - .5) * .45, distance = 10 + Math.random() * 12;
      shard.className = "clear-shard"; shard.src = assets.particle; shard.alt = ""; shard.style.setProperty("--x", `${Math.cos(angle) * distance}px`); shard.style.setProperty("--y", `${Math.sin(angle) * distance - 7}px`); shard.style.setProperty("--spin", `${Math.round((Math.random() - .5) * 180)}deg`); effect.append(shard);
    }
    burstLayer.append(effect); setTimeout(() => effect.remove(), 400);
  }
  function showMatchEffects(groups) {
    const streaks = document.createDocumentFragment();
    for (const { cells } of groups) {
      const [firstRow, firstCol] = cells[0];
      const [lastRow, lastCol] = cells[cells.length - 1];
      const start = positionAt(firstRow, firstCol);
      const end = positionAt(lastRow, lastCol);
      if (!start || !end) continue;
      const streak = document.createElement("i");
      const type = state.board[firstRow][firstCol]?.type;
      const distance = Math.hypot(end.x - start.x, end.y - start.y);
      streak.className = `match-streak effect-${type}`;
      streak.style.left = `${(start.x + end.x) / 2}px`;
      streak.style.top = `${(start.y + end.y) / 2}px`;
      streak.style.width = `${distance + distance / (cells.length - 1) * .75}px`;
      streak.style.setProperty("--direction", firstRow === lastRow ? "0deg" : "90deg");
      streaks.append(streak);
      setTimeout(() => streak.remove(), 500);
    }
    burstLayer.append(streaks);

  }

  function specialPulse(r, c, special) {
    const position = positionAt(r, c); if (!position) return;
    const pulse = document.createElement("i"); pulse.className = `special-pulse ${special}`; pulse.style.left = `${position.x}px`; pulse.style.top = `${position.y}px`; burstLayer.append(pulse); setTimeout(() => pulse.remove(), special === "rainbow" ? 1000 : 650);
  }
  function specialBeam(r, c, special) {
    const position = positionAt(r, c), board = boardEl.getBoundingClientRect(); if (!position) return;
    const beam = document.createElement("i"); beam.className = `special-beam ${special}`; beam.style.left = `${position.x}px`; beam.style.top = `${position.y}px`;
    if (special === "maguro") beam.style.width = `${board.width}px`; else beam.style.height = `${board.height}px`;
    burstLayer.append(beam); setTimeout(() => beam.remove(), 820);
  }
  function specialImpact(r, c, special) {
    const cell = boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`)?.parentElement, position = positionAt(r, c); if (!cell || !position) return;
    const rect = cell.getBoundingClientRect(), impact = document.createElement("i");
    impact.className = `special-impact ${special}`; impact.style.left = `${position.x}px`; impact.style.top = `${position.y}px`; impact.style.setProperty("--target-size", `${Math.min(rect.width, rect.height) * 1.25}px`);
    burstLayer.append(impact); setTimeout(() => impact.remove(), 720);
  }
  function sushiScatter(r, c, type, count = 9, distance = 74) {
    const position = positionAt(r, c); if (!position) return;
    for (let index = 0; index < count; index++) {
      const angle = Math.PI * 2 * index / count + (Math.random() - .5) * .55, shard = document.createElement("img"), travel = distance * (.55 + Math.random() * .55);
      shard.className = "special-sushi-shard"; shard.src = img[type]; shard.alt = ""; shard.style.left = `${position.x}px`; shard.style.top = `${position.y}px`;
      shard.style.setProperty("--x", `${Math.cos(angle) * travel}px`); shard.style.setProperty("--y", `${Math.sin(angle) * travel}px`); shard.style.setProperty("--turn", `${Math.round((Math.random() - .5) * 300)}deg`); shard.style.setProperty("--size", `${24 + Math.round(Math.random() * 18)}px`);
      burstLayer.append(shard); setTimeout(() => shard.remove(), 900);
    }
  }
  function specialHero(type, special) {
    const board = boardEl.getBoundingClientRect(), container = burstLayer.getBoundingClientRect();
    const hero = document.createElement("img"); hero.className = `special-hero ${special}`; hero.src = img[type]; hero.alt = "";
    hero.style.left = `${board.left - container.left + board.width / 2}px`; hero.style.top = `${board.top - container.top + board.height / 2}px`;
    burstLayer.append(hero); setTimeout(() => hero.remove(), 920);
  }
  function ikuraBurst() {
    const board = boardEl.getBoundingClientRect(), container = burstLayer.getBoundingClientRect(), x = board.left - container.left + board.width / 2, y = board.top - container.top + board.height / 2;
    for (let index = 0; index < 18; index++) {
      const angle = Math.PI * 2 * index / 18 + (Math.random() - .5) * .34, roe = document.createElement("i"), distance = 76 + Math.random() * 94;
      roe.className = "hero-ikura"; roe.style.left = `${x}px`; roe.style.top = `${y}px`; roe.style.setProperty("--x", `${Math.cos(angle) * distance}px`); roe.style.setProperty("--y", `${Math.sin(angle) * distance}px`); roe.style.setProperty("--size", `${19 + Math.round(Math.random() * 16)}px`);
      burstLayer.append(roe); setTimeout(() => roe.remove(), 820);
    }
  }
  function rainbowProjectile(fromR, fromC, toR, toC, delay) {
    const from = positionAt(fromR, fromC), to = positionAt(toR, toC); if (!from || !to) return;
    const dot = document.createElement("i"); dot.className = "rainbow-projectile"; dot.style.left = `${from.x}px`; dot.style.top = `${from.y}px`; dot.style.setProperty("--dx", `${to.x - from.x}px`); dot.style.setProperty("--dy", `${to.y - from.y}px`); dot.style.animationDelay = `${delay}ms`; burstLayer.append(dot); setTimeout(() => dot.remove(), delay + 650);
  }
  function ikuraProjectile(fromR, fromC, toR, toC, delay) {
    const from = positionAt(fromR, fromC), to = positionAt(toR, toC); if (!from || !to) return;
    const dot = document.createElement("i"); dot.className = "ikura-projectile"; dot.style.left = `${from.x}px`; dot.style.top = `${from.y}px`; dot.style.setProperty("--dx", `${to.x - from.x}px`); dot.style.setProperty("--dy", `${to.y - from.y}px`); dot.style.animationDelay = `${delay}ms`; burstLayer.append(dot); setTimeout(() => dot.remove(), delay + 650);
  }
  function ikuraHeroProjectile(toR, toC, delay) {
    const to = positionAt(toR, toC), board = boardEl.getBoundingClientRect(), container = burstLayer.getBoundingClientRect(); if (!to) return;
    const from = { x: board.left - container.left + board.width / 2, y: board.top - container.top + board.height / 2 }, dot = document.createElement("i");
    dot.className = "ikura-projectile hero-shot"; dot.style.left = `${from.x}px`; dot.style.top = `${from.y}px`; dot.style.setProperty("--dx", `${to.x - from.x}px`); dot.style.setProperty("--dy", `${to.y - from.y}px`); dot.style.animationDelay = `${delay}ms`;
    burstLayer.append(dot); setTimeout(() => dot.remove(), delay + 650);
  }
  function movePlusEffect(r, c) {
    const position = positionAt(r, c); if (!position) return;
    const pop = document.createElement("b"); pop.className = "move-plus"; pop.textContent = "+1 MOVE"; pop.style.left = `${position.x}px`; pop.style.top = `${position.y}px`; scoreLayer.append(pop); setTimeout(() => pop.remove(), 1200);
  }
  function teaMoveEffect(r, c) {
    const source = boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`), target = $("moveBadge"); if (!source || !target) return;
    const shell = $("gameShell").getBoundingClientRect(), from = source.getBoundingClientRect(), to = target.getBoundingClientRect(), token = document.createElement("b");
    token.className = "tea-move-token"; token.textContent = "+1"; token.style.left = `${from.left - shell.left + from.width / 2}px`; token.style.top = `${from.top - shell.top + from.height / 2}px`;
    token.style.setProperty("--dx", `${to.left - from.left + to.width / 2 - from.width / 2}px`); token.style.setProperty("--dy", `${to.top - from.top + to.height / 2 - from.height / 2}px`);
    missionLayer.append(token); target.classList.remove("tea-refill"); void target.offsetWidth; target.classList.add("tea-refill"); setTimeout(() => { token.remove(); target.classList.remove("tea-refill"); }, 900);
  }
  function teaSteam() {
    const board = boardEl.getBoundingClientRect(), container = burstLayer.getBoundingClientRect(), x = board.left - container.left + board.width / 2, y = board.top - container.top + board.height / 2;
    for (let index = 0; index < 6; index++) {
      const steam = document.createElement("i"); steam.className = "tea-steam"; steam.style.left = `${x + (index - 2.5) * 13}px`; steam.style.top = `${y + 5}px`; steam.style.setProperty("--drift", `${(index - 2.5) * 11}px`);
      burstLayer.append(steam); setTimeout(() => steam.remove(), 940);
    }
  }
  function missionFly(r, c, type) {
    const source = boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`), target = $("laneTrack"); if (!source || !target) return;
    const shell = $("gameShell").getBoundingClientRect(), from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
    const token = document.createElement("img"); token.className = "mission-fly"; token.src = img[type]; token.alt = "";
    token.style.left = `${from.left - shell.left + from.width / 2}px`; token.style.top = `${from.top - shell.top + from.height / 2}px`;
    const dx = to.left - from.left + 35 - from.width / 2, dy = to.top - from.top + to.height / 2 - from.height / 2;
    token.style.setProperty("--dx", `${dx}px`); token.style.setProperty("--dy", `${dy}px`); token.style.setProperty("--dx-mid", `${dx * .83}px`); token.style.setProperty("--dy-mid", `${dy * .83}px`);
    missionLayer.append(token); setTimeout(() => token.remove(), 620);
  }
  function collectSushi(type, amount, combo) {
    const total = (state.collected[type] || 0) + amount;
    state.collected[type] = total % 3;
    const plates = Math.floor(total / 3);
    if (plates) sendServingPlate(type, plates, combo);
    renderCollection();
  }
  function renderCollection() {
    const urgent = state.moves <= 3 || state.guestTarget - state.servedGuests <= 1;
    const targets = TYPES.filter(type => outstanding(type) > 0).sort((a,b) => (state.collected[b] || 0) - (state.collected[a] || 0));
    const priority = urgent && targets.length > 0;
    const types = priority ? targets : TYPES.filter(type => state.collected[type] > 0);
    const tray = $("collectionTray");
    const labels = types.map(type => {
      const carry = state.collected[type] || 0, plates = outstanding(type);
      return priority ? sushiName[type] + "はあと" + (plates * 3 - carry) + "個で" + plates + "皿" : carry + "/3";
    });
    const signature = types.join() + labels.join();
    if (tray.dataset.contents === signature) return;
    tray.dataset.contents = signature;
    tray.classList.toggle("priority",priority);
    tray.setAttribute("aria-label",priority ? "残りの注文" : "同じネタ3個で1皿。余りは次の手へ");
    tray.replaceChildren(...types.map((type,i) => {
      const item = document.createElement("span"), sushi = document.createElement("img"), amount = document.createElement("b");
      sushi.src = img[type]; sushi.alt = priority ? "" : sushiName[type]; amount.textContent = labels[i];
      item.append(sushi,amount);
      return item;
    }));
    tray.scrollLeft = 0;
  }
  function sendServingPlate(type, count, combo) {
    for (let index = 0; index < count; index++) {
      // Reserve the first waiting customer on the physical route before launching.
      const guest = state.customers.find(customer => (customer.orders[type] || 0) - (customer.reserved[type] || 0) > 0);
      if (!guest) break;
      guest.reserved[type] = (guest.reserved[type] || 0) + 1;
      reservedSushi[type] = (reservedSushi[type] || 0) + 1;
      const onTrain = expressActive;
      const express = onTrain || combo >= 3;
      const departAt = Math.max(performance.now(), nextPlateAt);
      nextPlateAt = departAt + (onTrain ? 680 : 210);
      const run = stageRun;
      const task = (async () => {
        await wait(Math.max(0, departAt - performance.now()));
        if (run !== stageRun) return;
        const plate = document.createElement("div");
        plate.className = `serving-plate${express ? " express-plate" : ""}`;
        const sushi = document.createElement("img"); sushi.src = img[type]; sushi.alt = "";
        plate.append(sushi); $("laneTrack").append(plate);
        $("serviceLane").classList.add("running");
        if (express) $("serviceLane").classList.add("express");
        $("laneTitle").textContent = "握りたてが回るよ！";
        onBelt.set(plate,{type,guest});
        updateHud();
        $("laneStatus").textContent = `${sushiName[type]} → ${guest.seat + 1}番席`;
        if (onTrain) {
          plate.classList.add("train-plate");
          await wait(expressRide(plate,guest));
        } else {
        const distance = Math.max(0, $("laneTrack").clientWidth * (guest.seat + .5) / seatCount() - (plate.offsetWidth || 0) / 2);
        const duration = (express ? 470 : 650) + distance * (express ? 1.3 : 2);
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        plate.animate(reduced ? [{opacity: 0}, {opacity: 1}] : [
          {transform: "translateX(-65px)", opacity: 1},
          {transform: `translateX(${distance}px)`, opacity: 1}
        ], {duration, easing: "linear", fill: "forwards"});
        await wait(duration);
        }
        if (run !== stageRun) return;
        onBelt.delete(plate);
        guest.reserved[type]--; reservedSushi[type]--;
        guest.orders[type]--; state.goals[type]--;
        guest.eatingUntil = performance.now() + 440;
        const lastPlate = customerComplete(guest) && !guest.counted;
        // Commit the ticket, served count and score together before the first repaint.
        if (lastPlate) {
          guest.counted = true;
          state.servedGuests++;
          state.score += 60;
          play("missionGet", .55);
        }
        deliveredPlates++;
        const card = $("customerOrder").querySelector(`[data-seat="${guest.seat}"]`);
        const bite = document.createElement("img"); bite.src = img[type]; bite.alt = ""; bite.className = "guest-bite";
        card?.querySelector(".guest-face").append(bite);
        if (onTrain && !reduceMotion.matches) {
          plate.classList.add("unloaded");
          plate.animate([{opacity:1},{opacity:0,translate:"35px 0"}],{duration:165,fill:"both"}).finished.then(()=>plate.remove(),()=>plate.remove());
        } else plate.remove();
        updateHud();
        $("laneStatus").textContent = `${guest.seat + 1}番席が取った！`;
        if (fxBuffer) cue(onTrain ? "arrival" : "plate",{
          level:lastPlate ? .77 : .92, pan:((guest.seat+.5)/seatCount()-.5)*.82
        });
        else if (!lastPlate) play("missionGet",.53);
        await wait(480);
        if (run !== stageRun) return;
        bite.remove(); guest.eaten++;
        updateHud();
        if (lastPlate && state.customersCreated < state.guestTarget) {
          const nextGuest = makeCustomer(guest.seat, state.customersCreated++);
          await wait(850);
          if (run !== stageRun || state.finishing) return;
          nextGuest.deadline = state.mode === "rush" ? (orderPausedAt ?? performance.now()) + customerPatience() * 1000 : 0;
          state.customers[guest.seat] = nextGuest;
          renderCustomerCards();
          $("laneStatus").textContent = `${guest.seat + 1}番席に新しいご注文！`;
          updateHud();
        } else if (lastPlate && goalsComplete()) {
          await wait(450);
        }
      })();
      deliveryTasks.push(task);
    }
  }
  function hideCheer() {
    clearTimeout(cheerTimer);
    $("chainCheer").hidden = true;
    $("chainCheer").textContent = "";
  }
  function showMascotCheer(combo, complete = false) {
    if (!complete && combo < 2) return;
    if (complete) stopVoice();
    speak(complete ? "thanks" : combo >= 5 ? "festival" : "chain", complete ? 100 : combo);
  }
  function announceChain() {
    hideCheer();
    if (state.combo < 2) return;
    if (state.combo >= 3 && !goalsComplete()) cue("roll",{level:.8});
    const label = ["","","いいね！","へい！お待ち！","大繁盛！","かっぱ寿司フィーバー！"];
    const cheer = $("chainCheer");
    cheer.textContent = expressActive ? "特急コンボ！　" + state.combo + "連鎖" : state.combo + "連鎖　" + label[Math.min(5,state.combo)];
    cheer.hidden = false;
    if (!goalsComplete()) showMascotCheer(state.combo);
    cheerTimer = setTimeout(hideCheer, 1700);
  }

  function showFiveMoveWarning() {
    const badge = $("moveBadge"); badge.classList.remove("five-warning"); void badge.offsetWidth; badge.classList.add("five-warning");
    play("fiveMove", .78); setHint("あと5手！ おしながきを仕上げよう！", true); setTimeout(() => badge.classList.remove("five-warning"), 850);
  }
  function showChefBonus() {
    const banner = document.createElement("div"), title = document.createElement("b"), copy = document.createElement("span");
    banner.className = "chef-bonus"; title.textContent = "寿"; copy.textContent = "おまかせボーナス！"; banner.append(title, copy); burstLayer.append(banner); setTimeout(() => banner.remove(), 1150);
  }
  function award(r, c, type, color = "blue", extra = 0) {
    const base = (scoreUnit[type] || scoreUnit.chip) + extra * 2;
    const value = base * (state.bonus ? 1 : Math.max(1, state.combo)); state.score += value; return value;
  }
  function markDelay(delays, entry, delay) { delays.set(entry, Math.min(delays.get(entry) ?? Infinity, delay)); }
  function mostCommonType() {
    const count = Object.fromEntries(TYPES.map((type) => [type, 0])); state.board.flat().forEach((piece) => { if (piece && !piece.special) count[piece.type]++; });
    return TYPES.reduce((best, type) => count[type] > count[best] ? type : best, TYPES[0]);
  }

  function expandSpecials(cellSet, rainbowTargets = new Map(), skipped = new Set(), initialDelays = new Map(), previewOnly = false) {
    const later = previewOnly ? () => {} : setTimeout;
    const cells = new Set(cellSet), delays = new Map(), queue = [], activated = new Set(), impacts = new Map();
    cellSet.forEach((entry) => { const delay = initialDelays.get(entry) || 0; markDelay(delays, entry, delay); queue.push(entry); });
    const add = (r, c, delay) => { if (!inBoard(r, c)) return; const entry = key(r, c); if (!state.board[r][c] && !state.gari.has(entry)) return; if (!cells.has(entry)) { cells.add(entry); queue.push(entry); } markDelay(delays, entry, delay); };
    const markHit = (r, c, special) => { if (!inBoard(r, c)) return; const entry = key(r, c); impacts.set(entry, special); };
    while (queue.length) {
      const entry = queue.shift(), [r, c] = coords(entry), piece = state.board[r]?.[c], baseDelay = delays.get(entry) || 0;
      if (!piece?.special || skipped.has(entry) || activated.has(entry)) continue;
      activated.add(entry);
      const actionDelay = baseDelay + 340;
      if (piece.special === "maguro") {
        later(() => specialHero(piece.type, "maguro"), baseDelay); later(() => { specialPulse(r, c, "row"); specialBeam(r, c, "maguro"); sushiScatter(r, c, piece.type, 11, 104); play(Math.random() < .5 ? "rocket1" : "rocket2"); }, actionDelay);
        for (let cc = 0; cc < SIZE; cc++) { const hitDelay = actionDelay + 240 + Math.abs(cc - c) * 62; add(r, cc, hitDelay); markHit(r, cc, "maguro"); }
      }
      if (piece.special === "tamago") {
        later(() => specialHero(piece.type, "tamago"), baseDelay); later(() => { specialPulse(r, c, "col"); specialBeam(r, c, "tamago"); sushiScatter(r, c, piece.type, 10, 92); play(Math.random() < .5 ? "rocket1" : "rocket2"); }, actionDelay);
        for (let rr = 0; rr < SIZE; rr++) { const hitDelay = actionDelay + 240 + Math.abs(rr - r) * 62; add(rr, c, hitDelay); markHit(rr, c, "tamago"); }
      }
      if (piece.special === "shrimp") {
        later(() => specialHero(piece.type, "shrimp"), baseDelay); later(() => { specialPulse(r, c, "bomb"); specialBeam(r, c, "shrimp"); sushiScatter(r, c, piece.type, 13, 94); play("simpleBomb"); }, actionDelay);
        [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const hitDelay = actionDelay + 310; add(r + dr, c + dc, hitDelay); markHit(r + dr, c + dc, "shrimp"); });
      }
      if (piece.special === "ikura") {
        if (previewOnly) continue; // Never roll or promise random hits in a preview.
        later(() => specialHero(piece.type, "ikura"), baseDelay);
        const targets = state.board.flatMap((row, rr) => row.map((target, cc) => target && (rr !== r || cc !== c) ? ({ r: rr, c: cc }) : null)).filter(Boolean).sort(() => Math.random() - .5).slice(0, 9);
        later(() => { specialPulse(r, c, "rainbow"); ikuraBurst(); sushiScatter(r, c, piece.type, 16, 110); if (!previewOnly) play("rainbowThrow"); targets.forEach((target, index) => ikuraHeroProjectile(target.r, target.c, index * 95)); }, actionDelay);
        targets.forEach((target, index) => { const hitDelay = actionDelay + 510 + index * 95; add(target.r, target.c, hitDelay); markHit(target.r, target.c, "ikura"); });
      }
      if (piece.special === "kappa") {
        later(() => specialHero(piece.type, "kappa"), baseDelay); later(() => { specialPulse(r, c, "bomb"); specialBeam(r, c, "kappa"); sushiScatter(r, c, piece.type, 12, 90); play("simpleBomb"); }, actionDelay);
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) { const hitDelay = actionDelay + 310; add(r + dr, c + dc, hitDelay); markHit(r + dr, c + dc, "kappa"); }
      }
      if (piece.special === "bomb") {
        if (!previewOnly) specialPulse(r, c, "bomb");
        if (!previewOnly) play("simpleBomb"); [[0, 0], [1, 0], [2, 0], [-1, 0], [-2, 0], [0, 1], [0, 2], [0, -1], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => add(r + dr, c + dc, baseDelay + 70));
      }
      if (piece.special === "row") { if (!previewOnly) specialPulse(r, c, "row"); if (!previewOnly) play(Math.random() < .5 ? "rocket1" : "rocket2"); for (let cc = 0; cc < SIZE; cc++) add(r, cc, baseDelay + Math.abs(cc - c) * 40); }
      if (piece.special === "col") { if (!previewOnly) specialPulse(r, c, "col"); if (!previewOnly) play(Math.random() < .5 ? "rocket1" : "rocket2"); for (let rr = 0; rr < SIZE; rr++) add(rr, c, baseDelay + Math.abs(rr - r) * 40); }
      if (piece.special === "rainbow") {
        if (!previewOnly) specialPulse(r, c, "rainbow");
        const target = rainbowTargets.get(entry) || mostCommonType(); if (!previewOnly) play("rainbowStart");
        let index = 0; for (let rr = 0; rr < SIZE; rr++) for (let cc = 0; cc < SIZE; cc++) { const targetPiece = state.board[rr][cc]; if (targetPiece && targetPiece.type === target && (rr !== r || cc !== c)) { const delay = baseDelay + index++ * 35; add(rr, cc, delay); if (!previewOnly) rainbowProjectile(r, c, rr, cc, delay); } }
        later(() => play("rainbowEnd"), baseDelay + Math.max(350, index * 35));
      }
    }
    return { cells, delays, activated, impacts };
  }
  function createSpecial(found, anchors) {
    const remaining = new Set(found.groups), candidates = [];
    while (remaining.size) {
      const [first] = remaining; remaining.delete(first);
      const cells = new Set(first.cells.map(([r, c]) => key(r, c)));
      for (let changed = true; changed;) {
        changed = false;
        for (const group of [...remaining]) {
          if (!group.cells.some(([r, c]) => cells.has(key(r, c)))) continue;
          group.cells.forEach(([r, c]) => cells.add(key(r, c))); remaining.delete(group); changed = true;
        }
      }
      if (cells.size >= 4) candidates.push({ cells });
    }
    if (!candidates.length) return null;
    const candidate = candidates.find(({ cells }) => anchors.some(({ r, c }) => cells.has(key(r, c)))) || candidates[0];
    const options = [...anchors, ...[...candidate.cells].map((entry) => { const [r, c] = coords(entry); return { r, c }; })];
    const anchor = options.find(({ r, c }) => candidate.cells.has(key(r, c)) && !state.board[r][c].special);
    if (!anchor) return null;
    const type = state.board[anchor.r][anchor.c].type;
    const straightFive = found.groups.some(({ cells }) => cells.length >= 5 && cells.some(([r, c]) => candidate.cells.has(key(r, c))));
    const kind = straightFive ? "rainbow" : candidate.cells.size >= 5 ? "bomb" : sushiSpecial[type];
    return { ...anchor, kind, type, score: straightFive ? "makeRainbow" : kind === "bomb" ? "makeBomb" : "makeSpecial" };
  }
  function scoreMatchedGroups(groups, created) {
    const scored = new Set();
    groups.forEach((group) => {
      const anchor = group.cells[0], groupKey = key(anchor[0], anchor[1]); if (scored.has(groupKey)) return; scored.add(groupKey);
      const hasCreated = created && group.cells.some(([r, c]) => r === created.r && c === created.c);
      const piece = state.board[anchor[0]][anchor[1]]; award(anchor[0], anchor[1], hasCreated ? created.score : "match3", piece?.type || "blue", Math.max(0, group.cells.length - 3));
    });
  }
  function scoreMix(plan) { if (!plan?.score) return; award(plan.center.r, plan.center.c, plan.score, state.board[plan.center.r]?.[plan.center.c]?.type || "blue"); }
  function scoreForSpecial(piece) { if (piece.special) return "crushSpecial"; return "chip"; }
  async function destroyCells(expanded, plan = null, regularGroups = null) {
    if (regularGroups?.length) {
      for (const { cells } of regularGroups) {
        cells.forEach(([r, c], index) => {
          const entry = key(r, c);
          if (expanded.cells.has(entry) && !expanded.delays.get(entry)) expanded.delays.set(entry, Math.min(index * 15, 70));
        });
      }
    }
    const entries = [...expanded.cells].filter((entry) => {
      const [r, c] = coords(entry);
      return state.board[r][c] || state.gari.has(entry);
    }).sort((a, b) => (expanded.delays.get(a) || 0) - (expanded.delays.get(b) || 0));
    const hitGari = new Set();
    const maxDelay = Math.max(0, ...entries.map((entry) => expanded.delays.get(entry) || 0)), flownTypes = new Set();
    const servingBatch = {};
    if (regularGroups?.length) scoreMatchedGroups(regularGroups, plan?.created); else scoreMix(plan);
    entries.forEach((entry) => {
      const [r, c] = coords(entry), delay = expanded.delays.get(entry) || 0;
      setTimeout(() => {
        for (const [dr, dc] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const target = key(r + dr, c + dc);
          const strength = state.gari.get(target);
          if (!strength || hitGari.has(target)) continue;
          hitGari.add(target);
          if (strength === 1) state.gari.delete(target); else state.gari.set(target, strength - 1);
          boardEl.querySelector(`.gari-cell[data-row="${r + dr}"][data-col="${c + dc}"]`)?.classList.add("gari-hit");
          burst(r + dr, c + dc, "red");
        }
        const piece = state.board[r]?.[c]; if (!piece) return;
        const tileEl = boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`), special = expanded.impacts?.get(entry); tileEl?.classList.add("crush"); burst(r, c, piece.type); if (special) specialImpact(r, c, special);
        if (!regularGroups || piece.special || plan) award(r, c, scoreForSpecial(piece), piece.type);
        if (!expressActive && state.goals[piece.type] - (reservedSushi[piece.type] || 0) > 0) {
          if (!flownTypes.has(piece.type)) { flownTypes.add(piece.type); missionFly(r, c, piece.type); }
        }
        servingBatch[piece.type] = (servingBatch[piece.type] || 0) + 1;
        addOmakaseClear();
        state.board[r][c] = null; updateHud();
      }, delay);
    });
    if (plan?.sound) play(plan.sound, .78); else if (!plan?.kind) playMatchSound(state.combo);
    await wait(maxDelay + (plan?.hold ?? 125));
    for (const [type, amount] of Object.entries(servingBatch)) collectSushi(type, amount, state.combo);
    collapse(); updateHud(); render();
    if (entries.length) await wait(state.combo >= 3 ? 112 : 145);
  }
  function collapse() {
    const fresh = new Set();
    for (let c = 0; c < SIZE; c++) {
      for (let bottom = SIZE - 1; bottom >= 0;) {
        if (!openCell(bottom, c)) { bottom--; continue; }
        let top = bottom;
        while (openCell(top - 1, c)) top--;
        let write = bottom;
        for (let r = bottom; r >= top; r--) {
          const piece = state.board[r][c];
          if (!piece) continue;
          state.board[write][c] = piece;
          if (write !== r) { piece.dropped = true; piece.dropDistance = write - r; }
          write--;
        }
        const refill = write - top + 1;
        for (; write >= top; write--) {
          const piece = tile();
          piece.dropped = true;
          piece.dropDistance = refill;
          state.board[write][c] = piece;
          fresh.add(piece);
        }
        bottom = top - 1;
      }
    }
    const chances = state.strongMatch ? [0, .65, .35, .15] : [];
    const chance = chances[state.combo] || 0;
    if (!goalsComplete() && fresh.size && Math.random() < chance && !findMatches().cells.size) seedCascade(fresh);
  }
  function seedCascade(fresh) {
    const candidates = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        if (!inBoard(r + 2 * dr, c + 2 * dc)) continue;
        const line = [0, 1, 2].map((offset) => state.board[r + offset * dr][c + offset * dc]);
        if (line.some((piece) => !piece)) continue;
        const incoming = line.filter((piece) => fresh.has(piece));
        const fixed = line.filter((piece) => !fresh.has(piece));
        if (incoming.length && fixed.length && fixed.every((piece) => !piece.special && piece.type === fixed[0].type)) {
          candidates.push({ incoming, type: fixed[0].type });
        }
      }
    }
    if (!candidates.length) return;
    const selected = candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0];
    for (const piece of selected.incoming) piece.type = selected.type;
    if (!state.strongMatch || state.combo > 2 || fresh.size < 9) return;
    const separate = candidates.filter(({ incoming }) => incoming.every((piece) => !selected.incoming.includes(piece)));
    if (separate.length && Math.random() < .2) {
      const bonus = separate[Math.floor(Math.random() * separate.length)];
      for (const piece of bonus.incoming) piece.type = bonus.type;
    }
  }
  function goalsComplete() { return state.servedGuests >= state.guestTarget && state.gari.size === 0 && Object.values(state.goals).every((amount) => amount <= 0); }

  function mixPlan(a, b, first, second, previewOnly = false) {
    if (!isSpecialMix(first, second)) return null;
    const firstKey = key(b.r, b.c), secondKey = key(a.r, a.c);
    const cells = new Set([firstKey, secondKey]), delays = new Map(), skipped = new Set(), rainbowTargets = new Map();
    if (first.special === "rainbow" && second.special === "rainbow") {
      if (!previewOnly) specialPulse(b.r, b.c, "rainbow");
      skipped.add(firstKey); skipped.add(secondKey);
      state.board.forEach((row, r) => row.forEach((piece, c) => {
        const entry = key(r, c);
        if (!piece && !state.gari.has(entry)) return;
        cells.add(entry);
        delays.set(entry, Math.round(Math.hypot(r - b.r, c - b.c) * 39));
      }));
      return { cells, delays, rainbowTargets, skipped, center: b, score: "mixRainbowRainbow", sound: "rainbowRainbow" };
    }
    if (first.special === "rainbow") rainbowTargets.set(firstKey, second.type);
    if (second.special === "rainbow") rainbowTargets.set(secondKey, first.type);
    return { cells, delays, rainbowTargets, skipped, center: b, score: "chip", sound: "fusion", hold: 150 };
  }
  async function resolveMatches(anchors = [], direct = null) {
    hideCheer();
    orderPausedAt = performance.now();
    deliveryTasks = []; deliveredPlates = 0; nextPlateAt = 0;
    updateOrderClock();
    try {
    if (expressActive) {
      $("game").classList.add("express-trip");
      $("departure").hidden = false;
      if (fxBuffer) cue("bell",{rate:reduceMotion.matches ? 1.25 : 1}); else play("stageOpen");
      await wait(reduceMotion.matches ? 560 : 1250);
      $("departure").hidden = true;
      direct.hold = animateTrain(direct.kind, direct.cells, direct.delays);
    }
    let pending = direct;
    while (true) {
      const found = pending ? { cells: pending.cells, groups: [] } : findMatches();
      if (!found.cells.size) {
        await Promise.all(deliveryTasks);
        announceChain();
        if (state.combo >= 6 && !goalsComplete()) awardRainbow();
        return;
      }
      state.combo++;
      showMatchEffects(found.groups);
      let created = null;
      if (!pending) {
        created = createSpecial(found, anchors);
        if (created) { const made = tile(created.type, created.kind); made.spawned = true; state.board[created.r][created.c] = made; found.cells.delete(key(created.r, created.c)); play("fusion"); }
      }
      const seedDelays = new Map(pending?.delays || []); const expanded = expandSpecials(found.cells, pending?.rainbowTargets, pending?.skipped, seedDelays);
      const plan = pending ? pending : { created, center: anchors[0] || { r: CENTER, c: CENTER }, hold: 120 };
      if (created) plan.created = created;
      await destroyCells(expanded, plan, pending ? null : found.groups);
      anchors = []; pending = null;
    }
    } finally {
      burstLayer.querySelectorAll(".clear-effect,.match-streak,.special-pulse,.rainbow-projectile").forEach(effect => effect.remove());
      if (orderPausedAt !== null) {
        const elapsed = performance.now() - orderPausedAt;
        if (orderDeadline) orderDeadline += elapsed;
        state.customers.forEach(guest => { if (guest.deadline) guest.deadline += elapsed; });
      }
      if (state.paused) state.pauseStartedAt = performance.now();
      orderPausedAt = null;
      $("serviceLane").classList.remove("running", "express");
      $("game").classList.remove("express-trip");
      $("departure").hidden = true;
      expressActive = false;
      $("laneTitle").textContent = deliveredPlates ? "ご注文をお届け！" : "回転すしレーン";
      $("laneStatus").textContent = deliveredPlates ? `${deliveredPlates}皿をお客さまがお受け取り！` : "ご注文の寿司をそろえよう";
      updateOrderClock();
    }
  }
  function awardRainbow() {
    const options = state.board.flat().filter((piece) => piece && !piece.special);
    if (!options.length) return;
    const piece = options[Math.floor(Math.random() * options.length)];
    piece.special = "rainbow";
    piece.spawned = true;
    render();
  }

  function chargeTarget() {
    return Object.keys(state.goals).filter((key) => state.goals[key] > 0)
      .find((key) => state.board.some((row) => row.some((piece) => piece?.type === key)))
      || (Object.values(state.goals).every((amount) => amount === 0) ? mostCommonType() : null);
  }
  async function activateCharge() {
    const type = chargeTarget();
    if (!type || !canUse("charge")) return;

    hideCheer(); clearMoveHint();
    expressActive = true;
    state.busy = true;
    state.chargeUses--;
    state.combo = 0;
    state.strongMatch = false;
    resetOmakaseGauge();
    updateHud();
    const cells = new Set(), delays = new Map();
    const center = { r: CENTER, c: CENTER };
    state.board.forEach((row,r) => row.forEach((piece,c) => {
      if (piece?.type === type) cells.add(key(r,c));
    }));
    await resolveMatches([], {cells,delays,kind:type,center});
    if (goalsComplete()) { await finish(true); return; }
    if (!hasPossibleMove()) shuffle();
    state.busy = false;
    defaultHint(); updateHud();
    scheduleMoveHint();
  }
  async function attemptMove(a, b) {
    if (preview || state.paused || state.busy || !state.started || !neighbors(a,b) || !openCell(a.r,a.c) || !openCell(b.r,b.c)) return;
    hideCheer(); clearMoveHint(); state.busy = true; state.combo = 0;
    const first = state.board[a.r][a.c], second = state.board[b.r][b.c]; swap(a, b); play("move"); render();
    document.querySelectorAll(`[data-row="${a.r}"][data-col="${a.c}"],[data-row="${b.r}"][data-col="${b.c}"]`).forEach((node) => node.classList.add("swap")); await wait(210);
    const mix = mixPlan(a, b, first, second), matched = findMatches().cells.size;
    if (!mix && !matched) { swap(a, b); play("miss"); render(); setHint("そこでは3つそろわないよ", true); await wait(260); defaultHint(); state.busy = false; updateTools(); updateOmakaseHud(); scheduleMoveHint(); return; }
    state.strongMatch = matched >= 4 || Boolean(mix);
    for (const type of Object.keys(TOOL_CHARGE)) {
      state.booster[type] = Math.min(TOOL_CHARGE[type], state.booster[type] + 1);
    }
    state.moves--;
    const warningAtFiveMoves = state.moves === 5; state.omakaseGainEnabled = true; await resolveMatches(mix ? [] : [b, a], mix); state.omakaseGainEnabled = false; updateHud();
    if (goalsComplete()) { await finish(true); return; }
    if (state.moves <= 0) { await finish(false); return; }
    if (!hasPossibleMove()) { shuffle(); setHint("動ける場所がないためシャッフル！"); } else defaultHint();
    if (warningAtFiveMoves) showFiveMoveWarning();
    state.busy = false; updateTools(); updateOmakaseHud(); scheduleMoveHint();
  }
  function boosterImpact(r, c, kind) {
    const position = positionAt(r, c); if (!position) return;
    const effect = document.createElement("div"); effect.className = `booster-impact ${kind}`; effect.style.left = `${position.x}px`; effect.style.top = `${position.y}px`;
    const icon = kind === "knife" ? document.createElement("img") : document.createElement("i"); icon.className = `tool-icon tool-${kind}`; icon.setAttribute("aria-hidden", "true"); if (kind === "knife") { icon.src = "assets/boosters/sushi_chef_knife.png"; icon.alt = ""; } effect.append(icon); burstLayer.append(effect); setTimeout(() => effect.remove(), kind === "knife" ? 760 : 1280);
  }
  function shuffleShowcase() {
    const board = boardEl.getBoundingClientRect(), container = burstLayer.getBoundingClientRect(), effect = document.createElement("div"), icon = document.createElement("i");
    effect.className = "booster-impact shuffle"; effect.style.left = `${board.left - container.left + board.width / 2}px`; effect.style.top = `${board.top - container.top + board.height / 2}px`;
    icon.className = "tool-icon tool-plate"; icon.setAttribute("aria-hidden", "true"); effect.append(icon); burstLayer.append(effect); setTimeout(() => effect.remove(), 850);
  }
  function wasabiSplash(r, c) {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc, position = positionAt(rr, cc); if (!position) continue;
      const splash = document.createElement("i"), delay = Math.floor(Math.hypot(dr, dc)) * 95;
      splash.className = "wasabi-splash"; splash.style.left = `${position.x}px`; splash.style.top = `${position.y}px`; splash.style.animationDelay = `${delay}ms`;
      burstLayer.append(splash); setTimeout(() => splash.remove(), delay + 760);
    }
  }
  function radialPlan(r, c, initial = 0) {
    const cells = new Set(), delays = new Map(); for (let rr = Math.max(0, r - 1); rr <= Math.min(SIZE - 1, r + 1); rr++) for (let cc = Math.max(0, c - 1); cc <= Math.min(SIZE - 1, c + 1); cc++) { const entry = key(rr, cc); cells.add(entry); delays.set(entry, initial + Math.floor(Math.hypot(rr - r, cc - c)) * 100); }
    return { cells, delays, rainbowTargets: new Map(), skipped: new Set(), center: { r, c }, score: "mixRainbowRainbow", sound: "packUse", hold: 170 };
  }
  async function useOnCell(type, r, c) {
    state.busy = true; state.combo = 0;
    state.strongMatch = false;
    if (type === "hammer") { state.booster.hammer = 0; boosterImpact(r, c, "knife"); await wait(500); await resolveMatches([], { cells: new Set([key(r, c)]), delays: new Map([[key(r, c), 0]]), rainbowTargets: new Map(), skipped: new Set(), center: { r, c }, score: "chip", sound: "hammerUse" }); }
    if (type === "bomb") { state.booster.bomb = 0; boosterImpact(r, c, "wasabi"); await wait(760); wasabiSplash(r, c); await resolveMatches([], radialPlan(r, c)); }
    updateHud(); if (goalsComplete()) { await finish(true); return true; } if (!hasPossibleMove()) shuffle(); state.busy = false; updateTools(); updateOmakaseHud(); defaultHint(); scheduleMoveHint(); return true;
  }
  function shuffle() {
    const pieces = state.board.flat().filter(Boolean);
    for (let tries = 0; tries < 180; tries++) {
      const candidate = [...pieces];
      for (let i = candidate.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidate[i], candidate[j]] = [candidate[j], candidate[i]];
      }
      state.board = state.board.map((row, r) => row.map((_, c) => openCell(r, c) ? candidate.pop() : null));
      if (!findMatches().cells.size && hasPossibleMove()) break;
      if (tries === 179) fillStartingBoard();
    }
    play("shuffle"); render(); boardEl.classList.add("shuffling"); setTimeout(() => boardEl.classList.remove("shuffling"), 620);
  }
  async function sweetFestival() {
    const hasExistingSpecial = state.board.flat().some((piece) => piece?.special); if (!state.moves && !hasExistingSpecial) return;
    state.bonus = true; setHint("お祝いボーナス！"); showChefBonus(); play("bonusStart"); playLoop("bonusLoop", .32);
    const candidates = state.board.flatMap((row, r) => row.map((piece, c) => piece?.special ? null : ({ r, c }))).filter(Boolean).sort(() => Math.random() - .5);
    const order = ["maguro", "tamago", "shrimp", "ikura", "kappa"]; let index = 0;
    while (state.moves > 0 && candidates.length) {
      const target = candidates.pop(), existing = state.board[target.r][target.c]; if (!existing) continue;
      state.moves--; state.board[target.r][target.c] = tile(existing.type, order[index++ % order.length]); state.board[target.r][target.c].spawned = true; play("fusion"); updateHud(); render(); await wait(160);
    }
    const specials = new Set(); for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (state.board[r][c]?.special) specials.add(key(r, c));
    if (specials.size) await resolveMatches([], { cells: specials, delays: new Map(), rainbowTargets: new Map(), skipped: new Set(), center: { r: CENTER, c: CENTER }, score: null, sound: "bonusStart", hold: 150 });
    stopLoop("bonusLoop"); play("bonusEnd"); state.bonus = false; updateHud(); await wait(400);
  }
  function remainingOrders() {
    const orders = {...state.goals};
    for (let i = state.customersCreated; i < state.guestTarget; i++) {
      for (const [type,n] of Object.entries(customerOrders(i))) orders[type] = (orders[type] || 0) + n;
    }
    return Object.entries(orders).filter(([,n]) => n > 0);
  }
  function remainingSummary() {
    return remainingOrders().map(([type,n]) => sushiName[type] + n + "皿").join("、");
  }
  function showResult(success) {
    const run = stageRun, stars = success ? starCount() : 0;
    const lastStage = success && state.level === levels.length - 1;
    const guests = state.guestTarget - state.servedGuests;
    const dishes = remainingOrders().reduce((total,[,n]) => total + n,0);
    const close = guests === 1 && dishes === 1 && !state.gari.size;
    const card = $("result").querySelector(".result-card");
    card.classList.toggle("is-clear",success);
    card.scrollTop = 0;
    $("resultStage").textContent = "ステージ " + (state.level + 1);
    $("resultTitle").textContent = success ? (lastStage ? "全ステージクリア" : "クリア！") :
      close ? "おしい！ あとひと皿！" : guests ? "あと" + guests + "人！" : "あとガリ" + state.gari.size + "か所！";
    $("resultScore").textContent = state.score.toLocaleString("ja-JP") + "点";
    $("resultText").textContent = success ? state.servedGuests + "人全員にお届け ／ 残り" + state.moves + "手" :
      state.guestTarget + "人中" + state.servedGuests + "人にお届け";
    $("resultReason").textContent = success ? "" : state.failureReason || "手数がなくなりました";
    $("resultStars").replaceChildren(...[0,1,2].map(index => {
      const star = document.createElement("span");
      star.textContent = "★"; star.className = index < stars ? "earned" : "unearned";
      star.style.setProperty("--star-delay",(180+index*160)+"ms");
      star.setAttribute("aria-hidden","true");
      if (index < stars) setTimeout(() => {
        if (stageRun === run && state.finishing) play("star" + (index+1));
      },180+index*160);
      return star;
    }));
    $("resultStars").setAttribute("aria-label",stars + "つ星 / 3つ星");
    $("starCriteria").open = false;
    $("starThresholds").textContent = config().starPoints.map((n,i) => "★".repeat(i+1) + " " + n + "点").join("　");
    if (success) {
      $("resultDetail").textContent = rememberClear(stars) ? "成績保存済み" : "この環境では保存できません";
    } else {
      const groups = remainingSummary().split("、").filter(Boolean);
      if (state.gari.size) groups.push("ガリ" + state.gari.size + "か所");
      $("resultDetail").replaceChildren(...groups.map((label,i) => {
        const item = document.createElement("span");
        item.textContent = (i ? "" : "残りは") + label;
        return item;
      }));
    }
    $("resultButton").textContent = lastStage ? "最初から" : success ? "つぎの一皿へ" : "もう一度挑戦";
    $("result").classList.remove("hidden");
    updateHud();
  }
  async function finish(success, departingGuest = null) {
    if (state.finishing) return; state.pauseStartedAt=null; $("pausePanel").classList.add("hidden"); clearMoveHint(); state.busy = true; state.finishing = true; stopBgm();
    clearInterval(orderClock);
    closePreview();
    resetOmakaseGauge(); updateHud();
    if (success) { showMascotCheer(0, true); if (fxBuffer) cue("clear"); else play("bonusEnd"); }
    else {
      stopVoice();
      if (departingGuest) {
        updateCustomerCards();
        await wait(1450);
        departingGuest.left = true; updateCustomerCards();
        await wait(300);
      }
      play("gameOver"); await wait(350);
    }
    if ($("chainCheer").hidden === false) await wait(800);
    hideCheer();
    showResult(success);
  }
  function canUse(type) {
    if (state.paused || state.busy || !state.started || state.finishing) return false;
    return type === "charge" ? state.chargeUses > 0 && state.omakaseCount >= OMAKASE_TARGET :
      state.booster[type] >= TOOL_CHARGE[type];
  }
  function toolPlan(type, target) {
    let cells = new Set(), label = "";
    if (type === "shuffle") {
      return {type, cells, value:0, label:"盤面の寿司をランダムに並べ替え"};
    } else if (type === "charge") {
      const kind = chargeTarget();
      if (!kind) return null;
      state.board.forEach((row,r) => row.forEach((piece,c) => {
        if (piece?.type === kind) cells.add(key(r,c));
      }));
      label = sushiName[kind] + " " + cells.size + "個をまとめて回収！";
    } else {
      const {r,c} = target;
      if (!state.board[r]?.[c]) return null;
      cells = type === "hammer" ? new Set([key(r,c)]) : radialPlan(r,c).cells;
      label = (type === "hammer" ? "1マス" : "周囲3×3") + "を回収・タップで変更";
    }
    const effect = expandSpecials(cells, undefined, undefined, undefined, true);
    const random = [...effect.activated].some(entry => {
      const [r,c] = coords(entry);
      return state.board[r][c].special === "ikura";
    });
    if (random) label = label.split("・")[0] + "＋ランダムに最大9マス";
    return {type, target, cells:effect.cells, label, value:orderValue(effect.cells)};
  }
  function bestTool(only) {
    let best = null;
    function consider(plan) {
      if (plan && (!best || plan.value > best.value)) best = plan;
    }
    for (const type of only ? [only] : ["hammer","bomb","charge"]) {
      if (!canUse(type)) continue;
      if (type === "charge" || type === "shuffle") consider(toolPlan(type));
      else state.board.forEach((row,r) => row.forEach((piece,c) => {
        if (piece) consider(toolPlan(type,{r,c}));
      }));
    }
    return best;
  }
  function displayPreview(plan) {
    preview = plan;
    $("game").classList.add("previewing");
    $("confirmTools").hidden = false;
    $("previewTitle").textContent = toolNames[plan.type] + " · 0手";
    $("confirmTool").textContent = plan.type === "charge" ? "出発！" : "使う";
    setHint(plan.label);
    boardEl.querySelectorAll("[data-row]").forEach(node => {
      const {row,col} = node.dataset;
      node.classList.toggle("affected",plan.cells.has(key(row,col)));
      node.classList.toggle("aim",plan.target?.r === +row && plan.target?.c === +col);
    });
    updateTools(); updateOmakaseHud();
  }
  function closePreview() {
    preview = null;
    $("game").classList.remove("previewing");
    $("confirmTools").hidden = true;
    boardEl.querySelectorAll(".affected,.aim").forEach(node => node.classList.remove("affected","aim"));
    defaultHint();
  }
  function selectBooster(type) {
    checkOrderTimeout();
    if (preview || !canUse(type)) return;
    const plan = bestTool(type);
    clearMoveHint(); clearSelection(); hideCheer();
    if (!plan) { setHint("ご注文のネタが出ると使えます"); scheduleMoveHint(); return; }
    render(); displayPreview(plan);
  }
  $("cancelTool").addEventListener("click", () => {
    if (!preview || state.busy) return;
    closePreview(); updateHud(); scheduleMoveHint();
  });
  $("confirmTool").addEventListener("click", async () => {
    checkOrderTimeout();
    if (!preview || !canUse(preview.type)) return;
    const {type,target} = preview;
    closePreview();
    if (type === "charge") return activateCharge();
    if (type === "shuffle") {
      state.busy = true;
      state.booster.shuffle = 0; shuffleShowcase(); shuffle(); updateHud();
      await wait(620);
      state.busy = false; updateHud(); setHint("お皿をまわしました"); scheduleMoveHint();
      return;
    }
    return useOnCell(type,target.r,target.c);
  });

  boardEl.addEventListener("pointerdown", (event) => { const tileEl = event.target.closest(".tile"); if (!tileEl || state.busy || state.paused || !state.started) return; event.preventDefault(); clearMoveHint(); state.pointer = { r: +tileEl.dataset.row, c: +tileEl.dataset.col, x: event.clientX, y: event.clientY }; tileEl.setPointerCapture?.(event.pointerId); });
  boardEl.addEventListener("pointermove", (event) => { if (state.pointer) event.preventDefault(); });
  boardEl.addEventListener("pointerup", async (event) => {
    checkOrderTimeout();
    const tileEl = event.target.closest(".tile"), start = state.pointer; state.pointer = null; if (!tileEl || !start || state.busy || state.paused || !state.started) return; event.preventDefault();
    if (preview) {
      if (preview.target) displayPreview(toolPlan(preview.type,start));
      return;
    }
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    const swipeThreshold = Math.min(30, tileEl.clientWidth * .6);
    const isSwipe = Math.hypot(dx, dy) >= swipeThreshold;
    if (!isSwipe) { await tapTile(start); return; }
    const target = { r: start.r + (Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0), c: start.c + (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0) };
    if (!openCell(target.r, target.c) || !state.board[target.r][target.c]) { scheduleMoveHint(); return; }
    clearSelection(); await attemptMove(start, target);
  });
  boardEl.addEventListener("pointercancel", () => { state.pointer = null; scheduleMoveHint(); });
  document.querySelectorAll(".booster").forEach((button) => button.addEventListener("click", () => selectBooster(button.dataset.booster)));
  $("startButton").addEventListener("click", () => { play("click"); openLevelSelect(); });
  $("levelPrev").addEventListener("click", () => { if (state.levelPage > 0) { state.levelPage--; play("click"); renderLevelSelect(); } });
  $("levelNext").addEventListener("click", () => { if ((state.levelPage + 1) * LEVELS_PER_PAGE < levels.length) { state.levelPage++; play("click"); renderLevelSelect(); } });
  $("levelBackButton").addEventListener("click", () => { $("levelSelect").classList.add("hidden"); $("intro").classList.remove("hidden"); play("click"); });
  $("levelGrid").addEventListener("click", (event) => { const button = event.target.closest(".level-choice"); if (button) startSelectedLevel(Number(button.dataset.level)); });
  $("resultButton").addEventListener("click", () => { if (!state.finishing || $("result").classList.contains("hidden")) return; if (goalsComplete()) state.level = state.level === levels.length - 1 ? 0 : state.level + 1; $("result").classList.add("hidden"); stopAllLoops(); resetStage(); openCurtain(); beginGameBgm(); });
  $("chargeButton").addEventListener("click", () => selectBooster("charge"));
  const volumeDialog = $("volumeDialog");
  const auditionButtons = document.querySelectorAll("[data-audition]");
  for (const button of auditionButtons) button.addEventListener("click", () => playAudition(button.dataset.audition));
  function updateSoundButton() {
    const level = Math.max(gainFor("music"), gainFor("effects"), gainFor("voice"));
    $("soundButton").setAttribute("data-level", !level ? "silent" : level < .5 ? "quiet" : "loud");
    $("soundButton").setAttribute("aria-label", "音量設定・" + (state.muted ? "ミュート中" : "全体 " + levelsByChannel.master + "%"));
  }
  function renderVolumeSettings() {
    updateSoundButton();
    for (const [channel, value] of Object.entries(levelsByChannel)) {
      const slider = $(channel + "Volume");
      slider.value = value;
      slider.setAttribute("aria-valuetext", value + "%");
      $(channel + "Percent").textContent = value + "%";
    }
    $("muteToggle").setAttribute("data-muted", String(state.muted));
    $("muteToggle").textContent = state.muted ? "音をオンにする" : "ミュートする";
    for (const button of auditionButtons) button.disabled = !fxBuffer || !gainFor("effects");
    $("volumeStatus").textContent = state.muted ? "「音をオンにする」で試聴できます"
      : !levelsByChannel.master ? "全体の音量が 0% です"
      : !(levelsByChannel.music || levelsByChannel.voice || levelsByChannel.effects) ? "すべての音量が 0% です"
      : !levelsByChannel.effects ? "効果音の音量が 0% です"
      : !fxBuffer ? "この環境では試聴できません"
      : "音量の変更はすぐに反映されます";
  }
  for (const channel of Object.keys(levelsByChannel)) {
    $(channel + "Volume").addEventListener("input", event => {
      levelsByChannel[channel] = Number(event.target.value);
      applyVolumes();
      renderVolumeSettings();
      try { localStorage.setItem(VOLUME_KEY, JSON.stringify(levelsByChannel)); } catch { /* Session only. */ }
    });
  }
  $("muteToggle").addEventListener("click", () => {
    state.muted = !state.muted;
    if (state.muted) {
      stopVoice(); stopBgm(); stopEffects(); matchAudio?.suspend().catch(() => {});
    } else {
      enableMatchAudio(); resumeBgm();
    }
    applyVolumes();
    renderVolumeSettings();
  });
  function openVolumeSettings() {
    volumePausedGame = state.started && !state.paused && !state.finishing;
    stopCues();
    if (volumePausedGame) pauseGame(true);
    renderVolumeSettings();
    volumeDialog.showModal();
  }
  for (const id of ["soundButton","introVolume","pauseVolume"]) $(id).addEventListener("click",openVolumeSettings);
  $("closeVolume").addEventListener("click", () => volumeDialog.close());
  volumeDialog.addEventListener("close", () => {
    stopCues();
    if (state.paused && !volumePausedGame) matchAudio?.suspend().catch(()=>{});
    const resume = volumePausedGame;
    volumePausedGame = false;
    if (resume && !state.finishing) resumeGame();
  });
  function pauseGame(forVolume = false) {
    if (!state.started || state.finishing || state.paused) return;
    state.paused=true; state.pauseStartedAt=performance.now(); state.pointer=null; clearSelection(); clearMoveHint();
    if (!forVolume) {
      stopVoice(); stopBgm(); stopEffects(); matchAudio?.suspend().catch(()=>{});
      $("pausePanel").classList.remove("hidden");
    }
    updateHud();
  }
  function resumeGame() {
    if (!state.paused || document.hidden) return;
    const now=performance.now();
    const duration=Math.max(0,(orderPausedAt ?? now)-state.pauseStartedAt);
    state.customers.forEach(g=>{if(g.deadline)g.deadline+=duration;});
    if(orderDeadline)orderDeadline+=duration;
    state.paused=false; state.pauseStartedAt=null; $("pausePanel").classList.add("hidden");
    if(!state.muted){enableMatchAudio();resumeBgm();} updateHud();scheduleMoveHint();
  }
  $("pauseButton").addEventListener("click",()=>pauseGame());
  $("resumeButton").addEventListener("click",resumeGame);
  document.querySelectorAll("[data-mode-choice]").forEach(button=>button.addEventListener("click",()=>setMode(button.dataset.modeChoice)));
  document.addEventListener?.("visibilitychange", () => {
    if (!document.hidden) return;
    stopCues();
    stopVoice();
    if (volumePausedGame) {
      volumePausedGame = false;
      stopBgm(); stopEffects(); matchAudio?.suspend().catch(()=>{});
      if (!state.finishing) $("pausePanel").classList.remove("hidden");
    } else pauseGame();
  });
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)") || {matches:false};
  let expressActive = false;
  function trainSounds(delays, start=0, audition=false, reduced=reduceMotion.matches) {
    if (!fxBuffer) return;
    cue(reduced ? "slice" : "ride",{pan:reduced ? 0 : -.57,delay:start,audition});
    const steps = [0,2,4,7,9,12,14,16];
    let previous=-100, index=0;
    for (const ms of [...delays].sort((a,b)=>a-b)) {
      if (ms-previous < 100 || index >= steps.length) continue;
      previous=ms;
      cue("pickup",{level:.78,delay:start+(ms+(reduced ? 0 : 260))/1000,
        rate:2**(steps[index++]/12),pan:reduced ? 0 : ms/1300-.48,audition});
    }
  }
  function animateTrain(type, cells, delays) {
    const board = boardEl.getBoundingClientRect();
    const size = board.width, ms = reduceMotion.matches ? 340 : 1840;
    const layer = document.createElement("div");
    layer.className = "express-journey";
    layer.setAttribute("aria-hidden","true");
    layer.innerHTML = '<i class="gold-track"></i><div class="express-car"><i class="wind"></i><i class="wagon"></i><img class="engine" src="assets/express.png" alt=""/></div>';
    const mount = boardEl.parentElement, frame = mount.getBoundingClientRect();
    Object.assign(layer.style,{left:board.left-frame.left-mount.clientLeft+"px",top:board.top-frame.top-mount.clientTop+"px", width:size+"px",height:size+"px"});
    mount.append(layer);
    const car = layer.querySelector(".express-car");
    const position = t => ({x:(-0.43+1.82*t)*size, y:(.91-.82*t)*size});
    const transform = t => {
      const p = position(t);
      return "translate("+p.x+"px,"+p.y+"px) translate(-50%,-50%) rotate(-24.25deg)";
    };
    if (!reduceMotion.matches) {
      car.animate([{transform:transform(0)},{transform:transform(1)}],{duration:ms, fill:"both"});
      layer.querySelector(".gold-track").animate([{opacity:0,clipPath:"inset(0 100% 0 0)"},{opacity:1,offset:.46,clipPath:"inset(0 45% 0 0)"},{opacity:1,offset:.79,clipPath:"inset(0)"},{opacity:0,clipPath:"inset(0 0 0 85%)"}],{duration:ms, fill:"both"});
    } else layer.hidden = true;
    let pickups=0;
    for (const entry of cells) {
      const [r,c] = coords(entry), x = (c+.5)/SIZE, y = (r+.5)/SIZE;
      const t = Math.max(.21,Math.min(.82,((x+.43)*1.82 + (.91-y)*.82)/3.9848 + .063));
      const delay = reduceMotion.matches ? 80 : Math.round(ms*t-285);
      delays.set(entry, delay);
      if (reduceMotion.matches) continue;
      const picked = document.createElement("img");
      picked.src = img[type]; picked.alt = ""; picked.className = "express-pickup"; layer.append(picked);
      const goal=position(t);
      const dx=goal.x - .127*size - size*x, dy=goal.y + .017*size - size*y;
      Object.assign(picked.style,{left:x*100+"%",top:y*100+"%"});
      picked.animate([
        {opacity:1,transform:"translate(-50%,-50%) scale(1)"},
        {opacity:1,transform:"translate(-50%,-50%) translate("+dx*.53+"px,"+(dy*.47-22)+"px) scale(1.16) rotate(-12deg)",offset:.47},
        {opacity:.95,transform:"translate(-50%,-50%) translate("+dx+"px,"+dy+"px) scale(.69)"}
      ],{duration:285,delay,easing:"ease-in"});
      for (let n=0;n<5;n++) {
        const glint=document.createElement("i"), angle=n*2*Math.PI/5 + r;
        glint.className="express-glint"; layer.append(glint);
        Object.assign(glint.style,{left:x*100+"%",top:y*100+"%"});
        const tx= Math.cos(angle)*size*.12, ty=Math.sin(angle)*size*.12;
        glint.animate([{transform:"scale(.4)",opacity:1},{transform:"translate("+tx*.53+"px,"+ty*.53+"px) scale(1.3)",offset:.43,opacity:1},{transform:"translate("+tx+"px,"+ty+"px) scale(.15)",opacity:0}],{duration:365,delay});
      }
      if(pickups++<3) {
        const cargo = document.createElement("img"); cargo.alt=""; cargo.src=img[type];
        layer.querySelector(".wagon").append(cargo);
        cargo.animate([{opacity:0,transform:"scale(.4)"},{opacity:1,transform:"scale(1.2)"},{opacity:1,transform:"scale(1)"}],{delay:delay+260,duration:165,fill:"both"});
      }
    }
    trainSounds(delays.values());
    setTimeout(()=>layer.remove(),ms+40);
    return ms + 30 - Math.max(...delays.values());
  }
  function expressRide(plate, guest) {
    const track = $("laneTrack"), width = track.clientWidth;
    const destination = width * (guest.seat + .5) / seatCount();
    const left = Math.min(width-plate.offsetWidth, Math.max(0,destination-plate.offsetWidth*.28));
    const time = reduceMotion.matches ? 380 : 650+left*1.55;
    const stop = "translateX("+left+"px)";
    plate.animate(reduceMotion.matches ? [{transform:stop,opacity:0},{transform:stop,opacity:1}] : [
      {transform:"translateX(-"+plate.offsetWidth+"px)"},
      {transform:"translateX("+(left+3)+"px)",offset:.87},
      {transform:stop}
    ],{duration:time,easing:"cubic-bezier(.24,.1,.35,1)",fill:"both"});
    return time+140;
  }

/* ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 * GameBull hooks. vite.gamebull.config.ts inserts this file inside their app.js function, right before their start-up
 * statement (`resetStage();` at the end of their IIFE, where their own tests insert their test handles too), because
 * their state (state, progress, levels) is not reachable from outside it. Their function declarations are mutable
 * bindings, so wrapping one here is seen by every caller that looks the name up when it runs (playbook section 22).
 * Their app.js file itself is never edited.
 *
 * Stage Mode (gb/ks-host.js = the API). Their game: 600 stages, all open in their stage list, no lives. GameBull:
 *  - every way into a stage asks GameBull first (POST /play/plays: 1 Life for the next stage; a stage already cleared
 *    is free or refused, as the admin set it): their stage list (startSelectedLevel), their result button
 *    (つぎの一皿へ / もう一度挑戦 / 最初から), and GameBull's own もう一度挑戦する after the time limit;
 *  - stages in order: stages after GameBull's next stage are locked in their stage list;
 *  - their clear (their own rule: every guest served, ガリ cleared) is reported with POST /play/stage-clears; their
 *    つぎの一皿へ waits for the report;
 *  - which stage their stage list opens on is the server's (highestCleared + 1), not this browser's save.
 * Their two modes (通常 / 繁忙チャレンジ) are kept: a clear in either is the stage's clear.
 * Display: their page lays itself out (loader.ts scales the frame only below 600 px of height). In the GameBull app's
 * expanded view their ♪ (top left) and stage plaque (top right) move inward, clear of the app's Done / collapse.
 * Sound: on by default (build 2, the user's request; their page starts muted), their 音量設定 stays the only switch.
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const ksApi = window.KSGB;
const ksEnv = window.KS_GB || {};
const ksLog = (...a) => console.log('[KS-GB]', ...a);
const KS_TOTAL = levels.length; // 600 (checked at build time)

/* ── GameBull's styles, after theirs; GameBull messages use their own overlay / card / button classes ── */
{
  const css = document.createElement('style');
  css.id = 'kssm-style';
  css.textContent = `
html,body{overscroll-behavior:none}
body{-webkit-touch-callout:none}
.game-shell .overlay.kssm-overlay{z-index:20}
.game-shell .overlay.kssm-overlay[hidden]{display:none}
.game-shell .overlay.kssm-overlay.kssm-wait{background:transparent;backdrop-filter:none}
.game-shell .overlay.kssm-overlay.kssm-wait.kssm-dim{background:#f6efdc99}
.kssm-wait-text{padding:12px 22px;border-radius:14px;background:#fffdf2;border:2px solid #c4141e;box-shadow:0 0 0 3px #e4bc67;color:#465835;font-weight:900;font-size:14px}
.game-shell .overlay .modal-card.kssm-card{max-height:100%;overflow:auto;padding:22px 20px 20px}
.game-shell .overlay .modal-card.kssm-card h2{margin:0 0 10px;font-size:20px;color:#b51a20}
.game-shell .overlay .modal-card.kssm-card p{margin:0 0 8px;font-size:14px;line-height:1.7;font-weight:700;white-space:pre-line;overflow-wrap:anywhere}
.kssm-card img{display:block;max-width:100%;max-height:26svh;margin:8px auto;border-radius:10px}
.kssm-card .primary-button{display:block;width:100%;min-width:0;margin:14px 0 0;font-size:16px;padding:11px 10px}
.kssm-card .volume-link{display:block;margin:12px auto 0}
.game-shell #startButton,.game-shell #resultButton{position:relative}
.kssm-badge{position:absolute;right:10px;top:0;transform:translateY(-62%);padding:1px 10px;border-radius:11px;background:#fffdf0;border:1.5px solid #c4141e;
  box-shadow:0 2px 0 #7a0b15;color:#b51a20;font:900 11px/1.6 "Yu Gothic","Hiragino Kaku Gothic ProN",system-ui,sans-serif;white-space:nowrap;letter-spacing:0;
  text-shadow:none;pointer-events:none}
.kssm-line{margin:8px 0 0;font-size:12px;line-height:1.45;font-weight:900;color:#3d6b3a;overflow-wrap:anywhere}
.kssm-line.kssm-warn{color:#b51a20}
.kssm-line[hidden]{display:none}
.game-shell #result .kssm-line{margin-top:6px;line-height:1.35}
.game-shell .level-select-card .kssm-line{margin:-6px 0 8px}
.game-shell .pause-card .kssm-line{margin:-4px 0 10px}
.level-grid .level-choice.kssm-locked{opacity:.38;filter:grayscale(.65);cursor:not-allowed}
.level-grid .level-choice .kssm-done{position:absolute;left:50%;bottom:-3px;transform:translateX(-50%);font-size:10px;line-height:1;color:#3d6b3a;font-weight:900}
.kssm-time{position:absolute;left:50%;bottom:var(--kssm-time-b,4px);transform:translateX(-50%);z-index:3;padding:0 9px;border-radius:8px;background:#3d2a1f;border:1px solid #f0c875;
  color:#fffdf0;font:900 10px/14px "Yu Gothic","Hiragino Kaku Gothic ProN",system-ui,sans-serif;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
html.kssm-timing .game-shell .topbar .brand-logo{width:100%;height:var(--kssm-logo-h);margin-bottom:var(--kssm-logo-mb);object-fit:contain}
.kssm-time.kssm-low{color:#ffb4a8;border-color:#ff8f80}
.kssm-time[hidden]{display:none}
html.kssm-corners .game-shell .topbar{padding-left:var(--kssm-pl,0px);padding-right:var(--kssm-pr,0px)}
html.kssm-corners .game-shell .overlay,html.kssm-corners .game-shell #result{padding-top:var(--kssm-band,22px)}
html.kssm-corners .game-shell .pause-card{max-height:calc(100svh - var(--kssm-band,22px) - 22px)}
html.kssm-corners .game-shell #result .result-card{max-height:calc(100svh - var(--kssm-band,22px) - 16px)}
`;
  document.head.appendChild(css);
}

/* ── no zoom (trap W7; the viewport seam covers the rest). Their panels and stage list keep their own touch scroll ── */
{
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, { passive: false });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) stop(e); });
  // A double tap zooms on iPhone (touch-action manipulation stops it without delaying their taps).
  document.documentElement.style.touchAction = 'manipulation';
}

/* ── the GameBull app's expanded view: its Done (top left, about 64x44) and collapse (top right, 44x44) float 4 px in
 * over the game's top corners (gamebull-whitelabel ImmersiveControls). Their ♪ sits in the top-left corner and their
 * stage plaque in the top-right one. loader.ts infers the view (KS_APP_CORNERS) and tells the frame's scale; then
 * their header row's sides move inward until both are clear (their sign takes the room between, their own grid), and
 * their panels start below the buttons. Their board keeps the height the app's max button gives. ── */
const KS_DONE_W = 72, KS_COLLAPSE_W = 56, KS_CORNER_H = 52; // screen px, 4 px past the app's buttons
let ksFitKey = '';
function ksFit() {
  const root = document.documentElement, shell = $('gameShell');
  const f = window.KS_FRAME || { scale: 1, left: 0, top: 0, screenW: window.innerWidth }, s = f.scale || 1;
  const corners = !!window.KS_APP_CORNERS;
  root.classList.remove('kssm-corners');
  root.style.removeProperty('--kssm-pl'); root.style.removeProperty('--kssm-pr'); root.style.removeProperty('--kssm-band');
  let key = 'no corners';
  if (corners && shell) {
    // their shell's edges on the screen (the frame may be scaled and centred by loader.ts)
    const r = shell.getBoundingClientRect(), sl = f.left + r.left * s, sr = f.left + r.right * s;
    const pl = Math.max(0, Math.ceil((KS_DONE_W - sl) / s)), pr = Math.max(0, Math.ceil((sr - (f.screenW - KS_COLLAPSE_W)) / s));
    const band = Math.max(0, Math.ceil((KS_CORNER_H - f.top) / s));
    if ((pl > 0 || pr > 0) && band > 0) {
      root.classList.add('kssm-corners');
      root.style.setProperty('--kssm-pl', pl + 'px');
      root.style.setProperty('--kssm-pr', pr + 'px');
      root.style.setProperty('--kssm-band', band + 'px');
      key = `their header between ${pl}px and ${pr}px, panels from ${band}px`;
    } else key = 'their page clear of the corners';
  }
  key = `${window.innerWidth}x${window.innerHeight} (scale ${s.toFixed(3)}): ${key}`;
  if (key !== ksFitKey) { ksFitKey = key; ksLog('Fit: ' + key + (corners ? ' (expanded view)' : '') + '.'); }
}
window.KSFit = ksFit;
window.addEventListener('resize', ksFit);
ksFit();

/* ── GameBull messages: one overlay in their shell, in the look of their panels ── */
const ksLayer = document.createElement('section');
ksLayer.className = 'overlay kssm-overlay';
ksLayer.hidden = true;
ksLayer.setAttribute('role', 'dialog');
ksLayer.setAttribute('aria-modal', 'true');
$('gameShell').appendChild(ksLayer);
const ksPara = (t) => { const p = document.createElement('p'); p.textContent = t; return p; };
function ksDialog(nodes, buttons) {
  const card = document.createElement('div');
  card.className = 'modal-card kssm-card';
  card.append(...nodes);
  for (const b of buttons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = b.primary ? 'primary-button' : 'volume-link';
    el.textContent = b.label;
    el.addEventListener('click', () => { ksLayer.hidden = true; ksLayer.replaceChildren(); if (b.run) b.run(); });
    card.appendChild(el);
  }
  clearTimeout(ksBusyTimer);
  // Their volume dialog sits in the browser's top layer, above any page element (trap W16).
  if (volumeDialog.open) volumeDialog.close();
  ksLayer.className = 'overlay kssm-overlay';
  ksLayer.replaceChildren(card);
  ksLayer.hidden = false;
}
// While a GameBull call runs: taps are held at once, a line shows after 400 ms.
let ksBusy = false, ksBusyTimer = 0;
function ksBusyOn() {
  ksBusy = true;
  ksLayer.className = 'overlay kssm-overlay kssm-wait';
  ksLayer.replaceChildren();
  ksLayer.hidden = false;
  clearTimeout(ksBusyTimer);
  ksBusyTimer = setTimeout(() => {
    if (!ksLayer.classList.contains('kssm-wait')) return;
    const t = document.createElement('div');
    t.className = 'kssm-wait-text';
    t.textContent = 'GameBullに接続しています…';
    ksLayer.classList.add('kssm-dim');
    ksLayer.replaceChildren(t);
  }, 400);
}
function ksBusyOff() {
  ksBusy = false;
  clearTimeout(ksBusyTimer);
  if (ksLayer.classList.contains('kssm-wait')) { ksLayer.hidden = true; ksLayer.className = 'overlay kssm-overlay'; ksLayer.replaceChildren(); }
}
function ksCloseToApp(to) {
  if (window.parent === window) return false;
  const m = { type: 'gamebull:close' };
  if (to) m.to = to;
  window.parent.postMessage(m, location.origin); // the loading page relays it to the app (trap W18)
  ksLog('gamebull:close sent to the loading page' + (to ? ' (to ' + to + ')' : '') + '.');
  return true;
}
// A GameBull line in one of their cards (created once per card, after `after` or at the card's end).
function ksLine(parent, id, after) {
  let el = parent.querySelector('#' + id);
  if (!el) {
    el = document.createElement('p'); el.id = id; el.className = 'kssm-line'; el.setAttribute('role', 'status');
    if (after && after.parentNode === parent) after.after(el); else parent.appendChild(el);
  }
  return el;
}
// A GameBull badge on the top edge of one of their buttons (adds no height to their cards).
function ksBadge(button, text) {
  let b = button.querySelector('.kssm-badge');
  if (!text) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); b.className = 'kssm-badge'; b.setAttribute('aria-hidden', 'true'); button.appendChild(b); }
  b.textContent = text;
}
const ksFmt = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ── GameBull's progress: their stage list opens on the server's next stage; stages after it are locked ── */
const ksSm = () => ksApi.context && ksApi.context.stageMode;
const ksNext = () => { const m = ksSm(); return m ? (m.nextStage === null ? KS_TOTAL : m.nextStage) : null; }; // 1-based
const ksHighest = () => { const m = ksSm(); return m ? Math.max(0, Math.min(m.highestCleared, KS_TOTAL)) : 0; };
// What a start of stage n costs (their buttons say it on a badge).
function ksCostText(n) {
  const m = ksSm();
  if (!m) return '';
  if (ksApi.attemptFor(n)) return '挑戦中・ライフは使いません';
  if (m.nextStage === null || n < m.nextStage) return m.freeReplays ? 'クリア済み・ライフは使いません' : 'クリア済み';
  return 'ライフを1つ使います（残り ' + ksApi.lives + '）';
}

const ksTheirOpenSelect = openLevelSelect;
openLevelSelect = function () {
  if (ksSm()) state.level = ksNext() - 1; // their list opens on (and marks) the stage GameBull offers
  ksTheirOpenSelect();
};
const ksTheirRenderSelect = renderLevelSelect;
renderLevelSelect = function () {
  ksTheirRenderSelect();
  ksDecorateSelect();
};
function ksDecorateSelect() {
  const m = ksSm();
  if (!m) return;
  const nx = m.nextStage, h = ksHighest();
  for (const b of $('levelGrid').querySelectorAll('.level-choice')) {
    const id = Number(b.dataset.level) + 1;
    if (nx !== null && id > nx) { b.disabled = true; b.classList.add('kssm-locked'); b.setAttribute('aria-label', `ステージ ${id}（未開放）`); }
    else if (id <= h && !b.querySelector('.saved-stars')) {
      // cleared on GameBull (another device or browser): their stars are this browser's, so a tick instead
      const t = document.createElement('small'); t.className = 'kssm-done'; t.textContent = '✓'; b.append(t);
    }
  }
  const running = ksApi.runningStage();
  const line = ksLine(document.querySelector('.level-select-card'), 'kssm-select-line', $('levelPageLabel'));
  line.textContent = running ? `ステージ ${running} は挑戦中です（ライフは使いません）`
    : nx === null ? `全${KS_TOTAL}ステージクリア済み（残りライフ ${ksApi.lives}）`
    : `ステージ ${nx} に挑戦するとライフを1つ使います（残り ${ksApi.lives}）`;
}

// Their title: GameBull's Lives on a badge at the top edge of their ステージをえらぶ.
function ksDecorateTitle() {
  ksBadge($('startButton'), ksSm() ? 'GameBull ライフ ' + ksApi.lives : '');
}
function ksSync() {
  if (!ksSm()) return;
  ksDecorateTitle();
  if (!$('levelSelect').classList.contains('hidden')) renderLevelSelect();
  if (!$('result').classList.contains('hidden')) ksResultDecor();
}
window.addEventListener('ks-gb:context', ksSync);
// Their "cannot be saved in this browser" note: GameBull saves the progress on the player's account.
const ksTheirRemember = rememberClear;
rememberClear = function (stars) { const ok = ksTheirRemember(stars); return ok || !!ksSm(); };

/* ── starts: every way into a stage asks GameBull for an attempt first ── */
let ksAttempt = null;   // the attempt running on their board
let ksClear = null;     // { attempt, state: sending | ok | replay | late | failed, line, promise }
let ksInternal = false;
const ksTheirStart = startSelectedLevel;
startSelectedLevel = function (level) {
  if (ksInternal) return ksTheirStart(level);
  ksRequestStart(level, () => ksTheirStart(level));
  return undefined;
};
function ksRefusal(e) {
  const buttons = [{ label: 'OK', primary: true }];
  if (['play.no_lives', 'stage_mode_required', 'launch_required', 'play.session_token_invalid', 'guest.session_invalid', 'play.session_token_expired'].includes(e.code) && ksApi.embedded)
    buttons.push({ label: 'GameBullに戻る', run: () => ksCloseToApp() });
  // Over their result, or a board GameBull stopped (time limit), their page has no other way out.
  if ($('levelSelect').classList.contains('hidden') && $('intro').classList.contains('hidden')) buttons.push({ label: 'ステージをえらぶ', run: ksOpenSelect });
  ksDialog([ksPara(e.message)], buttons);
}
async function ksRequestStart(level, go) {
  if (ksBusy || !Number.isInteger(level)) return;
  const stage = level + 1;
  if (ksClear && ksClear.state === 'failed') { ksClearFailed(ksClear.attempt); return; }
  ksBusyOn();
  let a;
  try {
    if (ksClear && ksClear.promise) await ksClear.promise; // their つぎの一皿へ waits for the clear report
    if (ksClear && ksClear.state === 'failed') { ksBusyOff(); ksClearFailed(ksClear.attempt); return; }
    a = await ksApi.begin(stage);
  } catch (e) {
    ksBusyOff();
    ksLog(`Stage ${stage} not started: ${e.code || e.message}.`);
    ksRefusal(e);
    ksSync();
    return;
  }
  ksBusyOff();
  if (ksAttempt && ksAttempt !== a && ksAttempt.attemptId !== a.attemptId) ksApi.left(ksAttempt.attemptId, 'another stage started');
  ksAttempt = a;
  ksClear = null;
  ksInternal = true;
  try { go(); } finally { ksInternal = false; }
  ksLog(`Stage ${stage} (${state.mode === 'rush' ? '繁忙チャレンジ' : '通常'}): their board opened (attempt ${a.attemptId}, ${a.kind}).`);
}
// Their result button (つぎの一皿へ / もう一度挑戦 / 最初から) starts a stage in their own click handler: GameBull's entry
// first (capture phase, before their handler), then their handler runs as delivered on a repeated click.
let ksPass = false;
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest && e.target.closest('#resultButton');
  if (!b || ksPass) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  if (!state.finishing || $('result').classList.contains('hidden')) return; // their own guard
  const level = goalsComplete() ? (state.level === levels.length - 1 ? 0 : state.level + 1) : state.level; // their rule
  ksRequestStart(level, () => { ksPass = true; try { b.click(); } finally { ksPass = false; } });
}, true);
// GameBull's way to their stage list (from a GameBull message over their result or a stopped stage).
function ksOpenSelect() {
  if (volumeDialog.open) volumeDialog.close();
  $('result').classList.add('hidden');
  $('pausePanel').classList.add('hidden');
  openLevelSelect();
}

/* ── their result: the clear report, and what their button costs ── */
const ksTheirResult = showResult;
showResult = function (success) {
  const a = ksAttempt, stage = state.level + 1;
  ksTheirResult(success);
  if (!a || a.stage !== stage) { ksResultDecor(); return; }
  ksAttempt = null;
  ksLog(`Stage ${stage}: their result, ${success ? 'clear' : 'not cleared'} (${state.servedGuests}/${state.guestTarget} guests, ${state.score} points, ${state.moves} moves left${state.failureReason ? ', ' + state.failureReason : ''}).`);
  if (success) ksSendClear(a);
  else { ksApi.missed(a.attemptId); ksClear = null; ksResultDecor(); }
};
function ksResultDecor() {
  const card = document.querySelector('#result .result-card');
  if (!card || !ksSm()) return;
  const next = goalsComplete() ? (state.level === levels.length - 1 ? 1 : state.level + 2) : state.level + 1;
  ksBadge($('resultButton'), ksClear && (ksClear.state === 'sending' || ksClear.state === 'failed') ? '' : ksCostText(next));
  const el = ksLine(card, 'kssm-result-line');
  el.textContent = ksClear ? ksClear.line : '';
  el.hidden = !ksClear;
  el.classList.toggle('kssm-warn', !!ksClear && (ksClear.state === 'failed' || ksClear.state === 'late'));
}
function ksSendClear(a) {
  const r = { attempt: a, state: 'sending', line: 'GameBullに記録しています…', promise: null };
  ksClear = r;
  ksResultDecor();
  r.promise = (async () => {
    const res = await ksApi.completeStage(a.attemptId);
    r.promise = null;
    if (res.ok) {
      const d = res.result;
      if (d.status === 'CLEARED' || d.status === 'ALREADY_CLEARED') { r.state = 'ok'; r.line = 'GameBullに記録しました（' + d.highestCleared + ' / ' + KS_TOTAL + '）'; }
      else if (d.status === 'REPLAY') { r.state = 'replay'; r.line = '再挑戦のクリア（GameBullの記録は変わりません）'; }
      else {
        r.state = 'late';
        r.line = '制限時間切れのため記録されませんでした';
        ksDialog([ksPara('制限時間切れのため、このクリアは記録されませんでした。\nもう一度挑戦すると、ライフを1つ使います。')], [
          { label: 'もう一度挑戦する', primary: true, run: () => startSelectedLevel(a.stage - 1) },
          { label: 'ステージをえらぶ', run: ksOpenSelect }]);
      }
      if (d.reward) ksShowReward(d.reward);
    } else if (res.final) {
      r.state = 'late';
      r.line = res.message;
    } else {
      r.state = 'failed';
      r.line = 'クリア記録を送信できませんでした';
      ksClearFailed(a, res.message);
    }
    if (ksClear === r) ksResultDecor();
  })();
}
function ksClearFailed(a, message) {
  ksDialog([ksPara(message || 'クリア記録をGameBullに送信できませんでした。通信を確認して、もう一度お試しください。')], [
    { label: 'クリア記録を再送信', primary: true, run: () => ksSendClear(a) },
    { label: '閉じる' }]);
}

/* ── time limit (GameBull requires one, at most 59 min): shown in the last 10 minutes, at 0 the attempt is over ── */
const ksTime = document.createElement('b');
ksTime.className = 'kssm-time';
ksTime.hidden = true;
ksTime.setAttribute('role', 'timer');
const ksSign = document.querySelector('.game-shell .shop-sign');
ksSign.appendChild(ksTime); // inside their sign's board, under their logo (see ksTimePlace)
// Their HUD has no free spot at every stage, mode and size (their plate row fills from stage 26, their board fills the
// width on tall phones), so while the time shows their sign makes the room: their sign keeps its size, their logo's
// box gets shorter by the pill's room (their object-fit: contain keeps its shape, smaller) and the pill takes that
// strip, above where their sign hangs over their row 2. Measured on every tick (trap W11).
const ksLogo = ksSign.querySelector('.brand-logo');
function ksTimePlace(show) {
  const root = document.documentElement;
  if (!show) { root.classList.remove('kssm-timing'); root.style.removeProperty('--kssm-logo-h0'); return; }
  const row2 = document.querySelector('.game-shell .service-summary');
  const sr = ksSign.getBoundingClientRect(), rr = row2 ? row2.getBoundingClientRect() : sr, lr = ksLogo.getBoundingClientRect();
  const wasOn = root.classList.contains('kssm-timing');
  // their logo's own height (as their CSS lays it out), from its width and shape
  const h0 = wasOn ? parseFloat(root.style.getPropertyValue('--kssm-logo-h0')) || lr.height : lr.height;
  const pb = parseFloat(getComputedStyle(ksSign).paddingBottom) || 0;
  const bottom = Math.max(pb, Math.ceil(sr.bottom - rr.top) + 2);      // the pill ends above their row 2
  const room = (ksTime.offsetHeight || 16) + 2 + (bottom - pb);
  if (!wasOn) root.style.setProperty('--kssm-logo-h0', h0 + 'px');
  root.style.setProperty('--kssm-time-b', bottom + 'px');
  root.style.setProperty('--kssm-logo-h', Math.max(12, h0 - room).toFixed(1) + 'px');
  root.style.setProperty('--kssm-logo-mb', room + 'px');
  root.classList.add('kssm-timing');
}
// A new window size lays their logo out again: measured afresh.
window.addEventListener('resize', () => { const root = document.documentElement; if (root.classList.contains('kssm-timing')) { root.classList.remove('kssm-timing'); root.style.removeProperty('--kssm-logo-h0'); ksTimePlace(true); } });
function ksTimeUp(a) {
  ksApi.timeUp(a.attemptId);
  ksAttempt = null;
  ksTime.hidden = true;
  ksTimePlace(false);
  if (volumeDialog.open) volumeDialog.close();
  pauseGame();                          // their own stop: board, guests' clocks, music and effects
  $('pausePanel').classList.add('hidden');
  ksLog(`Stage ${a.stage}: attempt time limit reached.`);
  ksDialog([ksPara('制限時間になりました。\nもう一度挑戦すると、ライフを1つ使います。')], [
    { label: 'もう一度挑戦する', primary: true, run: () => startSelectedLevel(a.stage - 1) },
    { label: 'ステージをえらぶ', run: ksOpenSelect }]);
}
// Their pause stops their guests' clocks, not GameBull's: the server measures an attempt from its start to the clear
// (Kurozumi QA). Their pause panel says so in the last 10 minutes.
const ksTheirPause = pauseGame;
pauseGame = function (forVolume = false) { ksTheirPause(forVolume); ksTick(); };
function ksTick() {
  const a = ksAttempt;
  const running = !!a && state.started && !state.finishing;
  const left = running ? ksApi.remainingMs(a.attemptId) : Infinity;
  if (running && left <= 0 && ksLayer.hidden) { ksTimeUp(a); return; }
  ksTime.hidden = !(left <= 600000);
  if (!ksTime.hidden) { ksTime.textContent = '残り ' + ksFmt(left); ksTime.classList.toggle('kssm-low', left <= 60000); }
  ksTimePlace(!ksTime.hidden);
  const pause = document.querySelector('#pausePanel .pause-card');
  if (pause) {
    const el = ksLine(pause, 'kssm-pause-time', pause.querySelector('p'));
    el.hidden = !(left <= 600000) || $('pausePanel').classList.contains('hidden');
    el.classList.toggle('kssm-warn', left <= 60000);
    if (!el.hidden) el.textContent = 'GameBullの制限時間は一時停止中も進みます（残り ' + ksFmt(left) + '）';
  }
}
setInterval(ksTick, 250);

/* ── stage 600: the server's all-clear reward ── */
const ksSafeUrl = (v) => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u : null; } catch { return null; } };
function ksShowReward(reward) {
  ksLog('All-clear reward: ' + reward.status + '.');
  if (reward.status === 'NONE_CONFIGURED') return;
  const text = { ISSUED: 'ギフト券が発行され、GameBullのクーポン一覧に入りました。', ALREADY_CLAIMED: 'この店舗の特典はすでに受け取り済みです。',
    OUT_OF_STOCK: '特典は一時的に在庫切れです。後でGameBullアプリのゲーム画面から受け取れます。' }[reward.status] || '特典の状態はGameBullでご確認ください。';
  const h = document.createElement('h2');
  h.textContent = reward.title || '全ステージ達成特典';
  const nodes = [h, ksPara('全' + KS_TOTAL + 'ステージ達成、おめでとうございます！'), ksPara(text)];
  if (reward.benefit) nodes.push(ksPara(reward.benefit));
  const img = ksSafeUrl(reward.imageUrl);
  if (img) { const im = new Image(); im.alt = reward.title || '全ステージ達成特典'; im.referrerPolicy = 'no-referrer'; im.src = img.href; nodes.push(im); }
  const buttons = [];
  const redeem = reward.status === 'ISSUED' && ksSafeUrl(reward.redeemUrl);
  if (redeem) buttons.push({ label: 'GameBullでギフト券を開く', primary: true, run: () => {
    // Inside the app the frame has no allow-popups: close the game and let the app open the coupon. Outside it, the link.
    const m = /^\/coupons\/[^/?#]+$/.exec(redeem.pathname);
    if (ksApi.embedded && ksCloseToApp(m ? m[0] : undefined)) return;
    const l = document.createElement('a'); l.href = redeem.href; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.click();
  } });
  buttons.push({ label: '閉じる', primary: !redeem });
  ksDialog(nodes, buttons);
}

/* ── sound: ON by default (build 2, the user's request 2026-12-16: "the audio is off by default, turn it on"; their
 * page starts muted on every load, as the other GameBull ports did: Yakitori build 3, trap W6). Their 音量設定 (their
 * speaker, title and pause) stays the only switch; its ミュートする / 音をオンにする is remembered (KappaSushiMatch3_Muted;
 * their page never saves its mute, their volume levels keep their own key). Browsers start audio only inside a tap:
 * their sound bank (their enableMatchAudio) starts in the player's first tap anywhere, and their music element is
 * unlocked in that tap (played silent and paused), so their beginGameBgm can start it when their stage opens after
 * GameBull's answer; where a browser still refuses it there (iPhone, trap W1) the next tap in the stage starts it
 * (their resumeBgm). The audio session plays through the phone's silent switch (trap W2). ── */
const KS_MUTED_KEY = 'KappaSushiMatch3_Muted';
{
  let choice = null;
  try { choice = localStorage.getItem(KS_MUTED_KEY); } catch { /* private mode: on */ }
  if (choice !== '1') state.muted = false; // their own flag; their start-up resetStage() draws their speaker from it
  ksLog(`Sound ${state.muted ? 'off (the player muted it before)' : 'on'}.`);
}
$('muteToggle').addEventListener('click', () => {  // after their own handler (theirs was added first)
  try { localStorage.setItem(KS_MUTED_KEY, state.muted ? '1' : '0'); } catch { /* private mode */ }
  ksLog('Sound ' + (state.muted ? 'off' : 'on') + ' (the player\'s choice, remembered).');
});
document.addEventListener('pointerdown', () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* n/a */ } }, { capture: true, once: true });
let ksMusicUnlocked = false;
for (const t of ['pointerup', 'touchend']) document.addEventListener(t, (e) => {
  if (!e.isTrusted || state.muted) return;
  enableMatchAudio(); // their audio context, created / resumed inside the tap
  if (!ksMusicUnlocked && bgm.paused) {
    ksMusicUnlocked = true;
    const el = bgm;
    el.muted = true;
    const p = el.play();
    const done = () => { if (bgm === el && !state.started) { el.pause(); el.currentTime = 0; } el.muted = false; };
    if (p && p.then) p.then(done, done); else done();
  }
  if (state.started && !state.paused && !state.finishing && !volumeDialog.open) resumeBgm();
}, { capture: true });

/* ── start-up: GameBull's progress and their pictures behind the loading page; a launch that cannot play says so ── */
{
  const toLoader = (p) => { try { if (window.parent.gbLoaderProgress) window.parent.gbLoaderProgress(p); } catch { /* not in our frame */ } };
  let signalled = false, picturesDone = false, contextDone = false, total = 0, loaded = 0;
  const done = () => {
    if (signalled) return;
    signalled = true;
    toLoader(1);
    try { if (window.parent.gbLoaderDone) window.parent.gbLoaderDone(); } catch { /* not in our frame */ }
  };
  const maybeDone = () => { if (picturesDone && contextDone) done(); };
  setTimeout(done, 20000); // never keep the loading page up on an answer that will not come
  toLoader(0.02);
  // Their page's pictures: the <img>s in their page and the pictures their CSS paints (listed at build time), counted
  // for the loading bar.
  const srcs = new Set([...document.images].map((i) => i.currentSrc || i.src).filter(Boolean));
  for (const p of ksEnv.pictures || []) srcs.add(new URL(p, location.href).href);
  total = srcs.size;
  const one = () => { loaded++; toLoader(0.05 + 0.9 * loaded / total); if (loaded >= total) { picturesDone = true; maybeDone(); } };
  for (const src of srcs) { const im = new Image(); im.onload = one; im.onerror = () => { ksLog('Picture not loaded: ' + src); one(); }; im.src = src; }
  if (!total) { picturesDone = true; }
  ksApi.check()
    .then((c) => {
      const m = c.stageMode;
      ksLog(`Progress ${m.highestCleared} / ${KS_TOTAL}, ${ksApi.lives} Lives, next stage ${m.nextStage === null ? 'none (all cleared)' : m.nextStage}.`);
      // Their board behind their title: GameBull's next stage (their own reset, nothing started).
      if (!state.started) { state.level = ksNext() - 1; resetStage(); }
      ksSync();
      return ksApi.settlePendingClears().catch(() => { /* sent again before the next start */ });
    })
    .catch((e) => {
      ksLog('Start-up message: ' + e.message);
      if (e.code === 'network') { ksDialog([ksPara(e.message)], [{ label: 'もう一度', primary: true, run: () => location.reload() }]); return; }
      const buttons = ksApi.embedded ? [{ label: 'GameBullに戻る', primary: true, run: () => ksCloseToApp() }, { label: '閉じる' }] : [{ label: 'OK', primary: true }];
      ksDialog([ksPara(e.message)], buttons);
    })
    .finally(() => { contextDone = true; maybeDone(); });
  try { if (window.parent.gbFrameReady) window.parent.gbFrameReady(); } catch { /* not in our frame */ }
}

/* ── localhost build only: test handles. auto() plays with their own move finder and move (chooseBestMove /
 * attemptMove, as their own hint does); clear() / fail() end the stage through their own finish(). ── */
if (ksEnv.dev) {
  let autoOn = false;
  const tick = async () => {
    if (autoOn && state.started && !state.busy && !state.paused && !state.finishing && !preview && ksLayer.hidden) {
      const move = chooseBestMove();
      if (move) await attemptMove(move.a, move.b);
    }
    setTimeout(tick, 120);
  };
  setTimeout(tick, 120);
  window.KSDev = {
    auto(on = true) { autoOn = !!on; },
    // Their clear rule met (every guest served, ガリ gone), then their own finish(true).
    clear() { state.servedGuests = state.guestTarget; state.gari.clear(); for (const k of Object.keys(state.goals)) state.goals[k] = 0; return finish(true); },
    fail() { state.moves = 0; return finish(false); },
    best() { const m = chooseBestMove(); return m ? { a: m.a, b: m.b } : null; },
    info() {
      return {
        level: state.level, stage: state.level + 1, mode: state.mode, started: state.started, finishing: state.finishing, paused: state.paused, busy: state.busy,
        moves: state.moves, served: state.servedGuests, target: state.guestTarget, muted: state.muted, ctx: matchAudio ? matchAudio.state : null, bgmPaused: bgm.paused,
        attempt: ksAttempt && { id: ksAttempt.attemptId, stage: ksAttempt.stage, kind: ksAttempt.kind, left: ksApi.remainingMs(ksAttempt.attemptId) },
        clear: ksClear && { state: ksClear.state, line: ksClear.line }, busyGB: ksBusy, layer: ksLayer.hidden ? null : ksLayer.innerText,
        lives: ksApi.context ? ksApi.lives : null, next: ksNext(), highest: ksHighest(), fit: ksFitKey,
        screens: ['intro', 'levelSelect', 'result', 'pausePanel'].filter((id) => !$(id).classList.contains('hidden')),
        time: ksTime.hidden ? null : ksTime.textContent
      };
    },
    dialogButtons: () => [...ksLayer.querySelectorAll('button')].map((b) => b.textContent),
    fit: ksFit
  };
}

  resetStage();
})();
