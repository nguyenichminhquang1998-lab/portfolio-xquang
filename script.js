"use strict";

const heroVideo = document.querySelector("#hero-video");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (heroVideo && !reducedMotion.matches) {
  const mobileViewport = window.matchMedia("(max-width: 39.99rem)");

  const loadHeroVideo = () => {
    if (reducedMotion.matches || heroVideo.dataset.loaded === "true") {
      return;
    }

    const source = mobileViewport.matches
      ? heroVideo.dataset.mobileSrc
      : heroVideo.dataset.desktopSrc;

    if (!source) {
      return;
    }

    heroVideo.dataset.loaded = "true";
    heroVideo.setAttribute("autoplay", "");
    heroVideo.src = source;
    heroVideo.load();

    const playAttempt = heroVideo.play();
    if (playAttempt) {
      playAttempt.catch(() => {
        // The poster remains visible if the browser blocks autoplay.
      });
    }
  };

  if (mobileViewport.matches) {
    if ("IntersectionObserver" in window) {
      const heroObserver = new IntersectionObserver((entries, observer) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadHeroVideo();
          observer.disconnect();
        }
      });

      heroObserver.observe(heroVideo);
    }
  } else {
    loadHeroVideo();
  }

  const stopHeroForReducedMotion = (event) => {
    if (!event.matches) {
      return;
    }

    heroVideo.pause();
    heroVideo.removeAttribute("autoplay");
    heroVideo.removeAttribute("src");
    delete heroVideo.dataset.loaded;
    heroVideo.load();
  };

  if (typeof reducedMotion.addEventListener === "function") {
    reducedMotion.addEventListener("change", stopHeroForReducedMotion);
  } else {
    reducedMotion.addListener(stopHeroForReducedMotion);
  }
}

const processVideo = document.querySelector("#process-video");

if (processVideo) {
  const soundButton = document.querySelector(".process-film__sound");
  const loadProcessVideo = () => {
    if (!processVideo.src) {
      processVideo.src = window.matchMedia("(max-width: 767px)").matches
        ? processVideo.dataset.mobileSrc
        : processVideo.dataset.desktopSrc;
    }
  };

  if (reducedMotion.matches || !("IntersectionObserver" in window)) {
    loadProcessVideo();
    processVideo.loop = false;
    processVideo.muted = false;
    processVideo.controls = true;
  } else {
    soundButton.hidden = false;
    soundButton.addEventListener("click", () => {
      const turnOn = processVideo.muted;
      processVideo.muted = !turnOn;
      soundButton.textContent = turnOn ? "Tắt tiếng" : "Bật tiếng";
      if (turnOn) {
        processVideo.currentTime = 0;
        processVideo.play().catch(() => {});
      }
    });

    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        loadProcessVideo();
        processVideo.play().catch(() => {
          processVideo.controls = true;
        });
      } else {
        processVideo.pause();
      }
    }, { threshold: 0.35 }).observe(processVideo);
  }
}

document.querySelectorAll(".video-facade").forEach((facade) => {
  facade.addEventListener("click", () => {
    const videoId = facade.dataset.youtubeId;

    if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      return;
    }

    const player = document.createElement("div");
    player.className = `${facade.className} video-facade--player`;

    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
    iframe.title = facade.dataset.videoTitle || "Video trên YouTube";
    iframe.allow = "autoplay; fullscreen; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";

    player.facade = facade;
    player.append(iframe);
    facade.replaceWith(player);
    iframe.focus();
  });
});

// Đóng một hạng mục ở trang More thì tắt luôn video đang phát bên trong.
document.querySelectorAll(".more-group").forEach((group) => {
  group.addEventListener("toggle", () => {
    if (!group.open) {
      group.querySelectorAll(".video-facade--player").forEach((player) => player.replaceWith(player.facade));
    }
  });
});

const rail = document.querySelector(".production-rail");

if (rail) {
  const links = [...rail.querySelectorAll("a")];
  const labels = links.map((link) => link.querySelector(".production-rail__label"));
  const names = labels.map((label) => label.textContent);
  const glyphs = "01/<>+-=#";
  let decoding = 0;

  links.forEach((link, index) => link.setAttribute("aria-label", names[index]));

  const setNear = (y) => links.forEach((link) => {
    const box = link.getBoundingClientRect();
    const distance = Math.abs(y - box.top - box.height / 2) / box.height;
    link.style.setProperty("--near", Math.max(0, 1 - distance / 2.5).toFixed(3));
  });

  // Tên mục hiện dần từ ký tự ngẫu nhiên, bắt đầu từ mục gần con trỏ nhất.
  const open = (from) => {
    links.forEach((link, index) => link.style.setProperty("--step", Math.abs(index - from)));

    if (reducedMotion.matches) {
      return;
    }

    cancelAnimationFrame(decoding);
    const start = performance.now();
    const draw = (now) => {
      let busy = false;

      labels.forEach((label, index) => {
        const progress = Math.max(0, (now - start - Math.abs(index - from) * 45) / 480);
        const shown = Math.floor(progress * names[index].length);
        busy ||= progress < 1;
        label.textContent = [...names[index]].map((letter, at) => (
          at < shown || letter === " " ? letter : glyphs[Math.floor(Math.random() * glyphs.length)]
        )).join("");
      });

      if (busy) {
        decoding = requestAnimationFrame(draw);
      }
    };
    decoding = requestAnimationFrame(draw);
  };

  rail.addEventListener("pointerenter", (event) => {
    setNear(event.clientY);
    open(Math.max(0, links.indexOf(event.target.closest?.("a") || document.elementFromPoint(event.clientX, event.clientY)?.closest("a"))));
  });
  rail.addEventListener("pointermove", (event) => setNear(event.clientY));
  rail.addEventListener("pointerleave", () => links.forEach((link) => link.style.setProperty("--near", 0)));
  rail.addEventListener("focusin", (event) => {
    if (!event.target.matches(":focus-visible")) {
      return;
    }
    const box = event.target.getBoundingClientRect();
    setNear(box.top + box.height / 2);
    if (!rail.contains(event.relatedTarget)) {
      open(links.indexOf(event.target));
    }
  });
  rail.addEventListener("focusout", (event) => {
    if (!rail.contains(event.relatedTarget)) {
      links.forEach((link) => link.style.setProperty("--near", 0));
    }
  });

  // Số của phần đang xem sáng màu vàng.
  const spy = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) {
      links.forEach((link) => link.toggleAttribute("aria-current", link.hash === `#${entry.target.id}`));
      rail.querySelector("[aria-current]")?.setAttribute("aria-current", "true");
    }
  }), { rootMargin: "-50% 0px -50% 0px" });
  links.forEach((link) => {
    const section = document.querySelector(link.hash);
    if (section) {
      spy.observe(section);
    }
  });
}

const briefForm = document.querySelector(".brief-form");
const briefFormStatus = document.querySelector("#brief-form-status");
const briefSuccess = document.querySelector("#brief-success");

if (briefForm && briefFormStatus && briefSuccess) {
  const submitButton = briefForm.querySelector('button[type="submit"]');

  briefForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!briefForm.reportValidity()) {
      return;
    }

    briefFormStatus.textContent = "";

    // Trường email riêng để Netlify gửi được thư xác nhận cho khách.
    const contact = briefForm.elements.contact.value.trim();
    briefForm.elements.email.value = contact.includes("@") ? contact : "";

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Đang gửi...";
    }

    try {
      const response = await fetch("/", {
        method: "POST",
        body: new FormData(briefForm),
      });

      if (!response.ok) {
        throw new Error("Brief submission failed");
      }

      briefForm.reset();
      briefForm.hidden = true;
      briefSuccess.hidden = false;
      briefSuccess.focus();
    } catch {
      briefFormStatus.textContent = "Chưa gửi được. Vui lòng thử lại hoặc nhắn Zalo cho XQuang.";
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Gửi lời nhắn";
      }
    }
  });
}

const filmStrip = document.querySelector("#film-strip");

const screenStage = document.querySelector("#screen-stage");
let screens = null;

document.querySelectorAll("[data-strip]").forEach((button) => {
  button.addEventListener("click", () => {
    const step = Number(button.dataset.strip);

    if (screens) {
      screens.go(screens.index() + step);
      return;
    }

    filmStrip.scrollBy({
      left: step * filmStrip.querySelector(".project-card").offsetWidth,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  });
});

// Màn hình cong 3D: chỉ tải khi khách cuộn gần tới; lỗi thì giữ dải phim thường.
const supportsWebGL = () => {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
};

if (screenStage && !reducedMotion.matches && "IntersectionObserver" in window && supportsWebGL()) {
  // Chuột: cuộn trang để đổi phim. Tay: mỗi lần vuốt đổi đúng một phim.
  const touchStage = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  screenStage.classList.add(touchStage ? "is-touch" : "is-tall");
  document.documentElement.classList.toggle("has-touch-stage", touchStage);

  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) {
      return;
    }

    observer.disconnect();
    import("./screens.js")
      .then((module) => module.start(screenStage))
      .then((api) => {
        screens = api;
      })
      .catch(() => {
        screenStage.classList.remove("is-tall", "is-touch", "is-3d");
        document.documentElement.classList.remove("has-touch-stage");
      });
  }, { rootMargin: "1000px 0px" }).observe(screenStage);

  document.querySelectorAll('.hero__works a').forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const cards = [...screenStage.querySelectorAll(".project-card")];
      const index = cards.indexOf(document.querySelector(link.hash));
      const room = screenStage.offsetHeight - screenStage.firstElementChild.offsetHeight;
      const header = document.querySelector(".site-header").offsetHeight;
      const top = screenStage.getBoundingClientRect().top + window.scrollY - header;
      screenStage.dataset.index = index;
      window.scrollTo({ top: top + (room * index) / (cards.length - 1), behavior: "smooth" });
    });
  });
}

const logoToggle = document.querySelector(".logo-run__toggle");

if (logoToggle) {
  logoToggle.addEventListener("click", () => {
    const paused = document.querySelector(".logo-run").classList.toggle("logo-run--paused");
    logoToggle.setAttribute("aria-pressed", String(paused));
    logoToggle.textContent = paused ? "Chạy tiếp" : "Dừng chạy";
  });
}

const filterButtons = document.querySelectorAll("[data-filter]");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    let visible = 0;

    document.querySelectorAll("[data-category]").forEach((card) => {
      card.hidden = Boolean(button.dataset.filter) && card.dataset.category !== button.dataset.filter;
      visible += card.hidden ? 0 : 1;
    });
    filterButtons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    document.querySelector("#filter-status").textContent = `Đang hiện ${visible} video`;
  });
});
