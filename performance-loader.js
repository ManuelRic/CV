// Keep optional physics downloads and setup out of the intro's critical path.
(function setupDeferredSkills() {
  const section = document.getElementById("skills");
  if (!section) return;
  let loading = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error(`Could not load ${src}`)); };
      document.body.appendChild(script);
    });
  }

  function loadSkills() {
    if (!loading) {
      loading = (async () => {
        if (!window.Matter) await loadScript("matter-js-master/build/matter.min.js");
        await loadScript("skills.js?v=initial-load-1");
      })().catch(error => { loading = null; console.warn(error.message); });
    }
    return loading;
  }

  function observeSkills() {
    if (!("IntersectionObserver" in window)) { loadSkills(); return; }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      loadSkills();
    }, { rootMargin: "400px 0px", threshold: 0 });
    observer.observe(section);
    section.addEventListener("pointerdown", loadSkills);
    section.addEventListener("focusin", loadSkills);
  }

  if (window.siteIsReady) observeSkills();
  else window.addEventListener("site:ready", observeSkills, { once: true });
})();

