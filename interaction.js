// 버튼 길게 누르기(홀드) 상호작용 모듈.
// 포인터(마우스/터치/펜)와 키보드 E 키를 지원한다.

const BLOCK_SELECTOR = 'dialog[open], [aria-modal="true"], .modal';
const CLICK_GUARD_MS = 600;

function isShown(el) {
  if (!el || !el.isConnected) return false;
  if (typeof el.checkVisibility === 'function') {
    return el.checkVisibility({ checkVisibilityCSS: true });
  }
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    if (n.hidden) return false;
    const s = getComputedStyle(n);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
  }
  return el.getClientRects().length > 0;
}

// 부팅 화면(#boot)이나 모달이 보이면 입력을 막는다.
function inputBlocked() {
  if (isShown(document.getElementById('boot'))) return true;
  return Array.from(document.querySelectorAll(BLOCK_SELECTOR)).some(isShown);
}

function isTypingTarget(t) {
  return !!t && t.nodeType === 1 && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

function readDuration(button) {
  const raw = button.dataset.hold;
  if (raw === undefined || String(raw).trim() === '') return 0;
  const ms = Number(raw);
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

/**
 * @param {HTMLButtonElement} button
 * @param {() => void} onComplete  홀드 완료(또는 즉시 모드 활성화) 시 정확히 한 번 호출
 * @param {(fraction: number) => void} [onProgress]  진행률 0..1, 프레임마다 호출
 * @returns {() => void} 해제 함수(리스너 제거 + 진행 중 홀드 취소)
 */
export function holdAction(button, onComplete, onProgress) {
  let active = null; // { source, pointerId, start, duration, raf }
  let done = false; // 완료 후 뗄 때까지 재시작 금지
  let lastPointerAt = -Infinity;

  let last = 0;
  // 손맛: 누르는 동안 .held(눌림), 완료 .pop(튀어오름), 일찍 떼면 .fizz(흔들림). --hold는 조준점 링용.
  const flash = (name) => {
    button.classList.remove('pop', 'fizz');
    void button.offsetWidth; // 애니메이션 재시작
    button.classList.add(name);
  };
  const progress = (f) => {
    document.documentElement.style.setProperty('--hold', f);
    button.classList.toggle('held', f > 0 && f < 1);
    if (f >= 1) flash('pop');
    else if (f === 0 && last > 0.06) flash('fizz');
    last = f >= 1 ? 0 : f;
    if (onProgress) onProgress(f);
  };
  const clear = (e) => button.classList.remove(e.animationName === 'act-pop' ? 'pop' : 'fizz');

  function stop(cancelled) {
    if (!active) return;
    const a = active;
    active = null;
    cancelAnimationFrame(a.raf);
    if (a.pointerId != null && button.hasPointerCapture?.(a.pointerId)) {
      try { button.releasePointerCapture(a.pointerId); } catch { /* 이미 해제됨 */ }
    }
    if (cancelled) progress(0);
  }

  function finish() {
    stop(false);
    done = true;
    progress(1);
    onComplete();
  }

  function tick() {
    if (!active) return;
    if (!isShown(button) || inputBlocked()) { stop(true); return; }
    const f = Math.min(1, (performance.now() - active.start) / active.duration);
    if (f >= 1) { finish(); return; }
    progress(f);
    active.raf = requestAnimationFrame(tick);
  }

  function begin(source, pointerId) {
    if (active || done) return false;
    if (button.disabled || !isShown(button) || inputBlocked()) return false;
    const duration = readDuration(button);
    if (duration === 0) { // 즉시 모드: 짧은 클릭/탭/키 입력
      done = true;
      flash('pop');
      onComplete();
      return true;
    }
    active = { source, pointerId, duration, start: performance.now(), raf: 0 };
    progress(0);
    active.raf = requestAnimationFrame(tick);
    return true;
  }

  function release(source) {
    // 프레임이 늦어 마지막 tick 전에 뗐어도 시간을 다 채웠으면 완료로 본다
    if (active && active.source === source) {
      if (performance.now() - active.start >= active.duration && isShown(button) && !inputBlocked()) finish();
      else stop(true);
    }
    if (!active && (source === 'pointer' || source === 'key')) done = false;
  }

  const onPointerDown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    lastPointerAt = performance.now();
    if (begin('pointer', e.pointerId) && active) {
      try { button.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    }
    e.preventDefault(); // 포커스 이동/텍스트 선택 방지(키보드 포커스는 유지)
  };
  const onPointerEnd = (e) => {
    if (active?.source === 'pointer' && e.pointerId !== active.pointerId) return;
    lastPointerAt = performance.now();
    release('pointer');
  };
  const onClick = (e) => {
    // 포인터가 이미 처리한 click은 중복이므로 삼킨다.
    e.preventDefault();
    const fromPointer = e.detail > 0 || performance.now() - lastPointerAt < CLICK_GUARD_MS;
    if (fromPointer || active) { e.stopImmediatePropagation(); return; }
    // 키보드(Enter/Space)·프로그램 click: 즉시 모드에서만 허용
    if (readDuration(button) === 0 && begin('click', null)) done = false;
    e.stopImmediatePropagation();
  };
  const onContextMenu = (e) => { if (active) e.preventDefault(); };

  const isE = (e) => e.code === 'KeyE' || e.key === 'e' || e.key === 'E';
  const onKeyDown = (e) => {
    if (!isE(e) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(e.target)) return;
    if (begin('key', null)) e.preventDefault();
  };
  const onKeyUp = (e) => { if (isE(e)) release('key'); };

  const cancelAll = () => { stop(true); done = false; };
  const onVisibility = () => { if (document.hidden) cancelAll(); };

  button.addEventListener('animationend', clear);
  button.addEventListener('pointerdown', onPointerDown);
  button.addEventListener('pointerup', onPointerEnd);
  button.addEventListener('pointercancel', onPointerEnd);
  button.addEventListener('lostpointercapture', onPointerEnd);
  button.addEventListener('click', onClick, true);
  button.addEventListener('contextmenu', onContextMenu);
  button.addEventListener('blur', cancelAll);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', cancelAll);
  document.addEventListener('visibilitychange', onVisibility);

  return function dispose() {
    cancelAll();
    button.classList.remove('held', 'pop', 'fizz');
    button.removeEventListener('animationend', clear);
    button.removeEventListener('pointerdown', onPointerDown);
    button.removeEventListener('pointerup', onPointerEnd);
    button.removeEventListener('pointercancel', onPointerEnd);
    button.removeEventListener('lostpointercapture', onPointerEnd);
    button.removeEventListener('click', onClick, true);
    button.removeEventListener('contextmenu', onContextMenu);
    button.removeEventListener('blur', cancelAll);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', cancelAll);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
