// 서울 라이브 3D — 역마다 승차·하차 기둥을 세우는 Three.js 장면
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

// "var(--series-on)" 같은 CSS 값을 Three.js 색으로 바꿉니다
function cssColor(value) {
  const m = /^var\((--[\w-]+)\)$/.exec(value.trim());
  return new THREE.Color(m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() : value);
}

// 위도·경도를 역들 한가운데를 원점으로 하는 미터 좌표로 바꿉니다 (x: 동쪽, z: 남쪽)
function project(stations) {
  const lats = stations.map((s) => s.lat), lons = stations.map((s) => s.lon);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const lon0 = (Math.min(...lons) + Math.max(...lons)) / 2;
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180), kz = 110574;
  return stations.map((s) => ({ x: (s.lon - lon0) * kx, z: -(s.lat - lat0) * kz }));
}

/**
 * container 안에 3D 장면을 만듭니다.
 * stations: [{ line, lineColor, name, lat, lon, series: [{ name, color, values }] }] — 노선 순서대로
 * scaleMax: 가장 높은 기둥이 닿는 값 (2D 그래프와 같은 세로축 최댓값)
 * format: 기둥 위 숫자 표시 함수
 * 돌려주는 setHour(i)로 HOURS[i] 시간대의 높이로 바꾸고,
 * setStation(k)로 stations[k] 역을 화면 가운데로 옮겨 강조합니다 (-1이면 선택을 풀고 전체로 돌아갑니다).
 */
export function createScene(container, stations, { scaleMax, format }) {
  const pos = project(stations);
  const extent = (k) => Math.max(...pos.map((p) => p[k])) - Math.min(...pos.map((p) => p[k]));
  const span = Math.max(1000, extent("x"), extent("z")); // 역들이 퍼진 너비(m)
  const W = span * 0.05;      // 기둥 굵기
  const MAX_H = span * 0.4;   // scaleMax일 때 기둥 높이
  const MIN_H = W * 0.04;     // 0명이어도 기둥 자리는 보이게
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const page = cssColor("var(--page)");
  const surface = cssColor("var(--surface)");
  const grid = cssColor("var(--grid)");
  const axis = cssColor("var(--axis)");

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = "scene-labels";
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.background = page;
  scene.fog = new THREE.Fog(page, span * 2.6, span * 6);

  // 카메라: 남동쪽 위 멀찍이서 내려다봅니다. 화면이 좁으면 더 물러납니다.
  const camera = new THREE.PerspectiveCamera(30, 2, span * 0.01, span * 12);
  const target = new THREE.Vector3(0, MAX_H * 0.3, 0);
  const fitFor = (aspect) => Math.min(2.2, Math.max(1, 1.9 / aspect));
  let fit = fitFor(container.clientWidth / container.clientHeight || 2);
  const wholeDistance = () => span * 1.75 * fit; // 모든 역이 들어오는 거리
  camera.position.copy(target).add(new THREE.Vector3(0.35, 0.6, 0.95).normalize().multiplyScalar(wholeDistance()));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enableDamping = true;
  const MAX_POLAR = Math.PI / 2 - 0.08; // 땅 아래로는 못 내려가게
  controls.maxPolarAngle = MAX_POLAR;
  controls.minDistance = span * 0.4;
  controls.maxDistance = span * 4;
  controls.update();

  // 장면이 휠과 손가락 밀기를 모두 가로채면 페이지를 내릴 수 없습니다.
  // 휠 확대는 장면을 한 번 누른 뒤에만(마우스가 나가면 다시 끔) 켜고, 세로로 미는 손가락은 페이지로 넘깁니다
  controls.enableZoom = false;
  renderer.domElement.style.touchAction = "pan-y";
  renderer.domElement.addEventListener("pointerdown", (e) => {
    controls.enableZoom = true;
    // 손가락으로는 가로로만 돌립니다. 기울기를 묶지 않으면 페이지를 내리려고 밀 때마다 장면이 기웁니다
    const touch = e.pointerType === "touch";
    controls.minPolarAngle = touch ? controls.getPolarAngle() : 0;
    controls.maxPolarAngle = touch ? controls.getPolarAngle() : MAX_POLAR;
  });
  renderer.domElement.addEventListener("pointerleave", () => { controls.enableZoom = false; });

  // 시점이 옮겨 갈 자리 { at, whole }. 사용자가 장면을 직접 움직이면 멈추고 사용자에게 맡깁니다
  let focus = null;
  controls.addEventListener("start", () => { focus = null; });

  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a4150, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-span * 0.5, span, span * 0.6); // 남서쪽 위
  scene.add(sun);

  // 바닥과 격자
  const size = span * 2.4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color: surface, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const gridHelper = new THREE.GridHelper(size, 24, grid, grid);
  gridHelper.position.y = 0.5;
  scene.add(gridHelper);

  // 노선: 같은 호선의 이웃한 역끼리 잇습니다 (데이터가 노선 순서라고 봅니다)
  for (let k = 1; k < stations.length; k++) {
    if (stations[k].line !== stations[k - 1].line) continue;
    const a = pos[k - 1], b = pos[k];
    const routeMat = new THREE.MeshBasicMaterial({ color: cssColor(stations[k].lineColor) });
    const dx = b.x - a.x, dz = b.z - a.z;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(dx, dz), 2, W * 0.15), routeMat);
    seg.position.set((a.x + b.x) / 2, 1, (a.z + b.z) / 2);
    seg.rotation.y = -Math.atan2(dz, dx);
    scene.add(seg);
  }

  function addLabel(className, text, center, x, y, z) {
    const el = document.createElement("div");
    el.className = `scene-label ${className}`;
    el.textContent = text;
    const obj = new CSS2DObject(el);
    obj.center.set(...center);
    obj.position.set(x, y, z);
    scene.add(obj);
    return obj;
  }

  // 역마다 받침, 이름표, 승차·하차 기둥
  const discGeo = new THREE.CylinderGeometry(W * 1.5, W * 1.5, 3, 48);
  const barGeo = new THREE.BoxGeometry(W, 1, W).translate(0, 0.5, 0); // 밑면이 땅에 붙게
  const bars = [];
  const marks = []; // 역마다 강조할 때 바꿀 것들
  stations.forEach((st, k) => {
    const { x, z } = pos[k];
    const disc = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: axis, roughness: 1 }));
    disc.position.set(x, 1.5, z);
    scene.add(disc);
    const nameLabel = addLabel("scene-station", st.name, [0.5, 0], x, 0, z + W * 1.6);
    const mark = { disc, lineColor: cssColor(st.lineColor), nameLabel, bars: [] };
    marks.push(mark);

    const n = st.series.length;
    st.series.forEach((s, j) => {
      const bx = x + (j - (n - 1) / 2) * W * 1.3; // 동서로 나란히
      const color = cssColor(s.color);
      const mesh = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: color, emissiveIntensity: 0.12, transparent: true }));
      mesh.position.set(bx, 0, z);
      mesh.scale.y = MIN_H;
      scene.add(mesh);
      const label = addLabel("scene-value", "", [0.5, 1], bx, MIN_H, z);
      label.element.style.color = s.color;
      const bar = { mesh, label, order: j, values: s.values, h: MIN_H, target: MIN_H, station: new THREE.Vector3(x, 0, z), paired: n > 1 };
      bars.push(bar);
      mark.bars.push(bar);
    });
  });

  // 좁은 화면에서는 기둥 위 숫자가 옆 역 숫자와 겹치므로, 역 이름 아래에 승차·하차 순으로 쌓습니다
  let compact = false;
  function placeLabels() {
    for (const { mesh, label, order, station } of bars) {
      if (compact) {
        label.position.set(station.x, 0, station.z + W * 1.6); // 역 이름표와 같은 자리
        label.center.set(0.5, -1.3 - order);                   // 이름표 높이만큼, 그다음 한 줄씩 아래로
      } else {
        label.position.copy(mesh.position);
        label.center.set(0.5, 1);
      }
    }
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // 화면 비율이 바뀌면(창 크기 조절, 휴대폰 회전) 보던 방향과 확대 정도는 두고 거리만 맞춥니다
    const nextFit = fitFor(w / h);
    camera.position.sub(controls.target).multiplyScalar(nextFit / fit).add(controls.target);
    fit = nextFit;
    compact = w < 600;
    placeLabels();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // 매 프레임 기둥 높이가 목표 높이를 부드럽게 따라갑니다
  const onScreen = new THREE.Vector3(), stationOnScreen = new THREE.Vector3(), step = new THREE.Vector3(), away = new THREE.Vector3();
  let last = 0;
  renderer.setAnimationLoop((t) => {
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;
    const k = reduceMotion.matches ? 1 : 1 - Math.exp(-dt * 8);
    // 바라보는 곳과 카메라를 똑같이 옮겨, 보던 방향과 확대 정도는 그대로 둡니다. 전체 보기로 돌아갈 때만 거리도 처음으로 되돌립니다
    if (focus) {
      step.copy(focus.at).sub(controls.target);
      away.copy(camera.position).sub(controls.target);
      const distance = away.length();
      const gap = focus.whole ? wholeDistance() - distance : 0;
      const arrived = Math.max(step.length(), Math.abs(gap)) < span * 0.001;
      const part = arrived ? 1 : k;
      controls.target.addScaledVector(step, part);
      camera.position.copy(controls.target).add(away.setLength(distance + gap * part));
      if (arrived) focus = null;
    }
    for (const b of bars) {
      b.h += (b.target - b.h) * k;
      b.mesh.scale.y = b.h;
      if (compact) continue;
      b.label.position.y = b.h + W * 0.15;
      // 나란한 기둥의 숫자가 겹치지 않게, 화면에서 역 중심의 왼쪽 기둥 숫자는 왼쪽으로, 오른쪽은 오른쪽으로 비킵니다
      if (b.paired) {
        const left = onScreen.copy(b.mesh.position).project(camera).x < stationOnScreen.copy(b.station).project(camera).x;
        b.label.center.x = left ? 0.75 : 0.25;
      }
    }
    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  });

  return {
    setHour(i) {
      for (const b of bars) {
        const v = b.values[i];
        b.target = Math.max(MIN_H, (v / scaleMax) * MAX_H);
        b.label.element.textContent = format(v);
      }
    },
    setStation(k) {
      marks.forEach((m, i) => {
        const selected = i === k, dim = k >= 0 && !selected;
        m.disc.material.color.copy(selected ? m.lineColor : axis);
        m.nameLabel.element.classList.toggle("selected", selected);
        m.nameLabel.element.classList.toggle("dim", dim);
        for (const b of m.bars) {
          b.mesh.material.opacity = dim ? 0.25 : 1;
          b.label.element.classList.toggle("dim", dim);
        }
      });
      focus = k >= 0 ? { at: new THREE.Vector3(pos[k].x, target.y, pos[k].z), whole: false } : { at: target, whole: true };
    },
  };
}
