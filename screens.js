import {
  AdditiveBlending, BufferAttribute, Color, DoubleSide, Group, LinearFilter, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, Texture, TextureLoader, Vector3, VideoTexture, WebGLRenderer,
} from "./assets/vendor/three.module.min.js";

const RADIUS = 10;
const HALF_ANGLE = 0.36;
const STEP = 0.8;
const HEIGHT = (RADIUS * HALF_ANGLE * 2 * 9) / 16;
const LIFT = 0.35;

// Uốn một tấm phẳng thành mặt cong nhìn từ bên trong, như màn hình phòng chiếu.
const curvedScreen = (mirror) => {
  const geometry = new PlaneGeometry(1, 1, 40, mirror ? 12 : 1);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);

  for (let i = 0; i < position.count; i += 1) {
    const angle = position.getX(i) * HALF_ANGLE * 2;
    const y = position.getY(i);
    colors.fill(mirror ? Math.max(0, 0.16 - (y + 0.5) * 0.36) : 1, i * 3, i * 3 + 3);
    position.setXYZ(i, RADIUS * Math.sin(angle), y * HEIGHT, -RADIUS * Math.cos(angle));
  }

  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
};

// Vẽ góc bo, lớp tối dưới chữ và viền vàng ngay trên mặt cong để chúng luôn xoay cùng hình.
// Khung 16 x 9 đơn vị; "pixel" là số đơn vị ứng với 1 px trên màn hình thật.
const pixel = { value: 0.016 };
const shade = { value: 1 };
const accent = { value: new Color("#f5b01a") };
const dressScreen = (material, hover) => {
  const front = Boolean(hover);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { pixel, shade, accent, hover: hover || { value: 0 } });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float pixel;
        uniform float shade;
        uniform float hover;
        uniform vec3 accent;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float corner = 16.0 * pixel;
        vec2 cornerBox = abs(vMapUv - 0.5) * vec2(16.0, 9.0) - vec2(8.0, 4.5) + corner;
        float cornerEdge = length(max(cornerBox, 0.0)) + min(max(cornerBox.x, cornerBox.y), 0.0) - corner;
        float cornerSoft = fwidth(cornerEdge);
        ${front ? `diffuseColor.rgb *= pow(1.0 - 0.86 * shade * clamp(1.0 - vMapUv.y / 0.5, 0.0, 1.0), 2.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, accent, hover * smoothstep(-2.0 * pixel - cornerSoft, -2.0 * pixel, cornerEdge));` : ""}
        diffuseColor.a *= 1.0 - smoothstep(-cornerSoft, 0.0, cornerEdge);`);
  };
  material.customProgramCacheKey = () => (front ? "screen" : "mirror");
  return material;
};

export const start = async (stage) => {
  const view = stage.firstElementChild;
  const cards = [...stage.querySelectorAll(".project-card")];
  const strip = stage.querySelector(".film-strip");
  const last = cards.length - 1;
  const header = document.querySelector(".site-header");
  const touch = stage.classList.contains("is-touch");
  const canvas = document.createElement("canvas");
  canvas.className = "screen-stage__canvas";
  canvas.setAttribute("aria-hidden", "true");

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x0e0d0c, 1);
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 80);
  const loader = new TextureLoader();
  const front = curvedScreen(false);
  const back = curvedScreen(true);

  const screens = await Promise.all(cards.map(async (card) => {
    // Hụt một ảnh thì màn hình đó tối cho tới khi clip chạy, không tắt cả khung cong.
    const texture = await loader.loadAsync(card.querySelector("img").getAttribute("src")).catch(() => new Texture());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    const hover = { value: 0 };
    const material = dressScreen(new MeshBasicMaterial({ map: texture, transparent: true }), hover);
    const mirror = dressScreen(new MeshBasicMaterial({
      map: texture, vertexColors: true, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
    }));
    const group = new Group();
    const reflection = new Mesh(back, mirror);
    reflection.scale.y = -1;
    reflection.position.y = -HEIGHT - 0.06;
    group.add(new Mesh(front, material), reflection);
    group.position.y = LIFT;
    scene.add(group);
    return { card, group, hover, material, mirror, texture, video: null };
  }));

  view.prepend(canvas);
  stage.classList.add("is-3d");
  strip.scrollLeft = 0;
  strip.tabIndex = -1;

  let active = -1;
  let current = 0;
  let pointer = 0;
  let sway = 0;
  let visible = false;
  let frame = 0;

  const room = () => stage.offsetHeight - view.offsetHeight;
  const raw = () => (touch ? Number(stage.dataset.index || 0) : Math.min(1, Math.max(0,
    (header.offsetHeight - stage.getBoundingClientRect().top) / room())) * last);

  // Dừng lại một nhịp ở mỗi màn hình để khách kịp xem.
  const target = () => {
    const value = raw();
    const base = Math.floor(value);
    const t = Math.min(1, Math.max(0, (value - base - 0.25) / 0.5));
    return base + t * t * (3 - 2 * t);
  };

  const resize = () => {
    const width = view.clientWidth;
    const height = view.clientHeight;
    const tangent = Math.tan((camera.fov * Math.PI) / 360);
    const fill = width < 640 ? 0.92 : 0.7;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = Math.max(
      (RADIUS * Math.sin(HALF_ANGLE)) / (fill * tangent * camera.aspect),
      HEIGHT / 2 / (0.66 * tangent),
    ) - RADIUS * Math.cos(HALF_ANGLE);
    camera.rotation.y = 0;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Đặt nút phát và tên dự án khít lên màn hình đang chiếu.
    const edge = new Vector3(RADIUS * Math.sin(HALF_ANGLE), LIFT, -RADIUS * Math.cos(HALF_ANGLE)).project(camera);
    const cardWidth = edge.x * width;
    pixel.value = 16 / cardWidth;
    shade.value = width < 640 ? 0 : 1;
    strip.style.setProperty("--card-width", `${cardWidth}px`);
    strip.style.setProperty("--card-top", `${((1 - edge.y) / 2) * height - (cardWidth * 9) / 32}px`);
  };

  const setPreview = (screen, on) => {
    const source = screen.card.dataset.preview;

    if (!source) {
      return;
    }

    if (on && !screen.video) {
      const video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.src = source;
      video.addEventListener("playing", () => {
        const texture = new VideoTexture(video);
        texture.colorSpace = SRGBColorSpace;
        texture.minFilter = LinearFilter;
        screen.material.map = texture;
        screen.mirror.map = texture;
        // Phải biên dịch lại để Three.js giải mã màu của video, nếu không vùng tối bị bợt.
        screen.material.needsUpdate = true;
        screen.mirror.needsUpdate = true;
      }, { once: true });
      screen.video = video;
    }

    if (on) {
      screen.video.play().catch(() => {});
    } else if (screen.video) {
      screen.video.pause();
    }
  };

  const activate = (index) => {
    if (index === active) {
      return;
    }

    active = index;
    screens.forEach((screen, i) => {
      const player = screen.card.querySelector(".video-facade--player");
      screen.card.classList.toggle("is-active", i === index);
      setPreview(screen, visible && i === index);

      if (player && i !== index) {
        player.replaceWith(player.facade);
      }
    });
  };

  // Chữ và nút phát là HTML phẳng: dời theo đúng phép chiếu của camera để dính vào màn hình.
  const follow = () => {
    const focal = view.clientHeight / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const angle = (active - current) * STEP;
    const shift = (focal * RADIUS * Math.sin(angle)) / (camera.position.z + RADIUS * Math.cos(angle));
    const turn = camera.rotation.y;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    strip.style.transform = Math.abs(turn) < 1e-4 && Math.abs(shift) < 0.1
      ? "none"
      : `matrix3d(${cos},0,0,${-sin / focal},0,1,0,0,0,0,1,0,${focal * sin},0,0,${cos}) translateX(${shift}px)`;
  };

  const draw = () => {
    frame = 0;

    if (!visible) {
      return;
    }

    const goal = target();
    current += (goal - current) * 0.14;
    const playing = active >= 0 && screens[active].card.querySelector(".video-facade--player");
    sway += ((playing ? 0 : pointer) - sway) * 0.06;
    camera.rotation.y = -sway * 0.035;
    activate(Math.round(current));
    stage.classList.toggle("is-moving", Math.abs(current - active) > 0.04);

    follow();

    screens.forEach((screen, i) => {
      const facade = screen.card.querySelector(".video-facade:not(.video-facade--player)");
      const lit = i === active && facade && facade.matches(":hover, :focus-visible");
      screen.hover.value += ((lit ? 1 : 0) - screen.hover.value) * 0.2;
      const offset = i - current;
      const distance = Math.abs(offset);
      screen.group.visible = distance < 2.2;
      screen.group.rotation.y = -offset * STEP;
      const light = 1 - Math.min(1, distance) * 0.72;
      screen.material.color.setScalar(light);
      screen.mirror.color.setScalar(light);
    });

    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  };

  new ResizeObserver(resize).observe(view);
  resize();
  view.addEventListener("pointermove", (event) => {
    pointer = event.pointerType === "mouse" ? (event.clientX / view.clientWidth) * 2 - 1 : 0;
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;

    if (active >= 0) {
      setPreview(screens[active], visible);
    }

    if (visible && !frame) {
      frame = requestAnimationFrame(draw);
    }
  }).observe(view);

  const go = (index) => {
    const next = Math.min(last, Math.max(0, index));

    if (touch) {
      stage.dataset.index = next;
      return;
    }

    const top = stage.getBoundingClientRect().top + window.scrollY - header.offsetHeight;
    window.scrollTo({ top: top + (room() * next) / last, behavior: "smooth" });
  };

  // Vuốt dọc: cuộn xuống là phim sau, cuộn lên là phim trước. Quãng vuốt và tốc độ không
  // tính. Ở phim đầu và phim cuối thì trả lại cho trang cuộn bình thường.
  if (touch) {
    let from = 0;
    let state = "";

    // Trang đang trôi theo đà mà chạm khung này thì dừng lại ở đây, không bay qua cả dải phim.
    const root = document.documentElement;
    const gap = () => view.getBoundingClientRect().top - header.offsetHeight;
    let coasting = false;
    let before = gap();
    document.addEventListener("touchstart", () => { coasting = false; }, { passive: true });
    document.addEventListener("touchend", () => { coasting = true; }, { passive: true });
    document.addEventListener("click", () => { coasting = false; }, true);
    window.addEventListener("scroll", () => {
      const now = gap();

      if (coasting && ((before > 0 && now <= 0 && raw() < last) || (before < 0 && now >= 0 && raw() > 0))) {
        coasting = false;
        root.style.overflow = "hidden";
        window.scrollTo({ top: window.scrollY + now, behavior: "instant" });
        requestAnimationFrame(() => requestAnimationFrame(() => { root.style.overflow = ""; }));
      }

      before = now;
    }, { passive: true });

    view.addEventListener("touchstart", (event) => {
      from = event.touches[0].clientY;
      state = event.touches.length === 1 ? "waiting" : "page";
    }, { passive: true });

    view.addEventListener("touchmove", (event) => {
      if (state === "page") {
        return;
      }

      const move = event.touches[0].clientY - from;
      const step = move < 0 ? 1 : -1;

      if (state === "waiting") {
        const next = raw() + step;
        const settled = Math.abs(gap()) < view.clientHeight * 0.12;

        if (!move) {
          return;
        }

        if (event.touches.length > 1 || !event.cancelable || next < 0 || next > last || !settled) {
          state = "page";
          return;
        }

        state = "swiping";
      }

      event.preventDefault();

      if (state === "swiping" && Math.abs(move) > 32) {
        state = "done";
        go(raw() + step);
      }
    }, { passive: false });
  }

  return { index: () => Math.round(raw()), go };
};
