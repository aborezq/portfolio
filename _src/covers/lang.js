// ?lang=ar turns a cover source Arabic and right-to-left before it is drawn
// (covers.css shows each data-lang block only in its own language).
(() => {
  const lang = new URLSearchParams(location.search).get("lang") === "ar" ? "ar" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
})();
